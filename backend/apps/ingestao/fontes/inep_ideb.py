"""Pipelines do IDEB (INEP): resultados por município e valores oficiais."""

import io
import zipfile
from pathlib import Path

import pandas as pd
from django.db.models import Q

from apps.educacao.choices import Etapa, Rede
from apps.educacao.models import IdebMunicipal, IdebOficial
from apps.territorios.models import UF, Regiao

from .. import catalogo
from ..carga import ResultadoCarga, sincronizar
from ..download import baixar_arquivo
from ..models import Fonte
from ..pipeline import DadosTransformados, Descartes, Pipeline
from ..transformacoes import ideb
from ..transformacoes.comum import normalizar_texto, para_registros
from .base import ErroDeDependencia, manter_municipios_existentes, remover_duplicatas

INDICADORES = list(ideb.INDICADORES)


def _conteudo_xlsx(caminho_zip: Path) -> bytes:
    """Cada .zip do IDEB traz a planilha em .xlsx (e uma cópia em .ods)."""
    with zipfile.ZipFile(caminho_zip) as z:
        planilhas = [n for n in z.namelist() if n.lower().endswith(".xlsx")]
        if len(planilhas) != 1:
            raise ValueError(f"Esperada 1 planilha .xlsx em {caminho_zip.name}; encontradas: {planilhas}")
        return z.read(planilhas[0])


def _validar(df: pd.DataFrame, chaves: list[str], descartes: Descartes) -> pd.DataFrame:
    """
    Validações comuns aos dois níveis: rede reconhecida, escalas, coerência com
    a fórmula do IDEB e unicidade.
    """
    sem_rede = df["rede"].isna()
    descartes.registrar(df[sem_rede], "rede_desconhecida")
    df = df[~sem_rede]
    fora = ideb.linhas_fora_da_faixa(df)
    descartes.registrar(df[fora], "valor_fora_da_escala")
    df = df[~fora]
    inconsistente = ideb.linhas_inconsistentes(df)
    descartes.registrar(df[inconsistente], "ideb_diferente_de_nota_media_vezes_rendimento")
    return remover_duplicatas(df[~inconsistente], chaves, descartes)


def _observacoes(planilha: pd.DataFrame, origem: str) -> list[str]:
    return [f"{origem}: {correcao}" for correcao in planilha.attrs.get("correcoes_de_colunas", [])]


class IdebMunicipiosPipeline(Pipeline):
    """IDEB por município, etapa, rede e edição (2005 a 2025)."""

    fonte = Fonte.INEP_IDEB_MUNICIPIOS
    chaves = ["municipio_id", "etapa", "rede", "ano"]

    def parametros(self) -> dict:
        return {"edicao": catalogo.IDEB_EDICAO}

    def extrair(self) -> list[Path]:
        return [
            baixar_arquivo(
                catalogo.url_ideb_municipios(etapa),
                self.pasta_bruta / "inep" / "ideb" / f"ideb_municipios_{nome}_{catalogo.IDEB_EDICAO}.zip",
                substituir=self.atualizar_arquivos,
            )
            for etapa, nome in catalogo.IDEB_ARQUIVOS_MUNICIPIOS.items()
        ]

    def transformar(self, origem: list[Path]) -> DadosTransformados:
        descartes, partes, lidas, observacoes = Descartes(), [], 0, []
        for etapa, caminho in zip(catalogo.IDEB_ARQUIVOS_MUNICIPIOS, origem, strict=True):
            planilha = ideb.ler_planilha(_conteudo_xlsx(caminho))
            observacoes += _observacoes(planilha, caminho.name)
            lidas += int(planilha["CO_MUNICIPIO"].astype(str).str.strip().str.fullmatch(r"\d{7}").sum())
            partes.append(ideb.municipais(planilha, etapa))

        df = pd.concat(partes, ignore_index=True)
        # O INEP não publica as redes privada e total por município.
        nao_publicada = df["rede"].isin([Rede.PRIVADA, Rede.TOTAL])
        descartes.registrar(df[nao_publicada], "rede_nao_publicada_por_municipio")
        df = manter_municipios_existentes(df[~nao_publicada], descartes)
        df = _validar(df, self.chaves, descartes)
        colunas = [*self.chaves, *INDICADORES, "motivo_ausencia", "nota_de_avaliacao_estadual"]
        return DadosTransformados(
            {"ideb": df[colunas]}, linhas_lidas=lidas, descartes=descartes, observacoes=observacoes
        )

    def carregar(self, dados: DadosTransformados) -> ResultadoCarga:
        return sincronizar(
            IdebMunicipal,
            para_registros(dados.tabelas["ideb"], ideb.CASAS_DECIMAIS),
            campos_unicos=["municipio", "etapa", "rede", "ano"],
            escopo=Q(),
        )


def _etapa_da_aba(nome_da_aba: str) -> str:
    nome = normalizar_texto(nome_da_aba)
    if "iniciais" in nome or "(ai)" in nome:
        return Etapa.ANOS_INICIAIS
    if "finais" in nome or "(af)" in nome:
        return Etapa.ANOS_FINAIS
    if "(em)" in nome or "medio" in nome:
        return Etapa.ENSINO_MEDIO
    raise ValueError(f"Não foi possível identificar a etapa da aba '{nome_da_aba}'.")


class IdebOficialPipeline(Pipeline):
    """
    IDEB oficial do Brasil, das regiões e das UFs (ponderado pelo INEP).

    As planilhas identificam a localidade pelo nome, às vezes abreviado
    ("R. G. do Norte"); o nome é mapeado para o código do IBGE.
    """

    fonte = Fonte.INEP_IDEB_OFICIAL
    chaves = ["abrangencia", "regiao_id", "uf_id", "etapa", "rede", "ano"]

    def parametros(self) -> dict:
        return {"edicao": catalogo.IDEB_EDICAO}

    def extrair(self) -> list[Path]:
        return [
            baixar_arquivo(
                catalogo.url_ideb_oficial(abrangencia),
                self.pasta_bruta / "inep" / "ideb" / f"ideb_{abrangencia}_{catalogo.IDEB_EDICAO}.zip",
                substituir=self.atualizar_arquivos,
            )
            for abrangencia in ("brasil", "regioes_ufs")
        ]

    def transformar(self, origem: list[Path]) -> DadosTransformados:
        regioes = {
            normalizar_texto(nome): codigo for codigo, nome in Regiao.objects.values_list("codigo", "nome")
        }
        ufs = {normalizar_texto(nome): codigo for codigo, nome in UF.objects.values_list("codigo", "nome")}
        if not ufs:
            raise ErroDeDependencia("Nenhuma UF no banco. Execute antes a fonte IBGE_LOCALIDADES.")

        descartes, partes, lidas, observacoes = Descartes(), [], 0, []
        for caminho in origem:
            conteudo = _conteudo_xlsx(caminho)
            for aba in pd.ExcelFile(io.BytesIO(conteudo)).sheet_names:
                planilha = ideb.ler_planilha(conteudo, aba)
                observacoes += _observacoes(planilha, f"{caminho.name} [{aba}]")
                parte = ideb.oficiais(planilha, _etapa_da_aba(aba), regioes, ufs)
                lidas += int(planilha.iloc[:, 1].notna().sum())
                partes.append(parte)

        df = pd.concat(partes, ignore_index=True)
        sem_local = df["abrangencia"].isna()
        descartes.registrar(df[sem_local], "localidade_nao_identificada")
        df = _validar(df[~sem_local], self.chaves, descartes)
        colunas = [*self.chaves, *INDICADORES, "motivo_ausencia", "nota_de_avaliacao_estadual"]
        return DadosTransformados(
            {"ideb": df[colunas]}, linhas_lidas=lidas, descartes=descartes, observacoes=observacoes
        )

    def carregar(self, dados: DadosTransformados) -> ResultadoCarga:
        return sincronizar(
            IdebOficial,
            para_registros(dados.tabelas["ideb"], ideb.CASAS_DECIMAIS),
            campos_unicos=["abrangencia", "regiao", "uf", "etapa", "rede", "ano"],
            escopo=Q(),
        )
