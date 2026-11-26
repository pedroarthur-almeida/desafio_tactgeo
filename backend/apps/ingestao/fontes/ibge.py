"""Pipelines das fontes do IBGE: Localidades, Malhas, População e PIB."""

import json
from pathlib import Path

import pandas as pd
from django.db.models import Q

from apps.socioeconomico.models import FontePopulacao, PibMunicipio, PopulacaoMunicipio
from apps.territorios.models import UF, ContornoMunicipio, Municipio, Regiao

from .. import catalogo
from ..carga import ResultadoCarga, sincronizar
from ..download import obter_json
from ..models import Fonte
from ..pipeline import DadosTransformados, Descartes, Pipeline
from ..transformacoes import ibge
from ..transformacoes.comum import para_registros
from .base import manter_municipios_existentes, remover_duplicatas


def _ler_json(caminho: Path):
    return json.loads(caminho.read_text(encoding="utf-8"))


class LocalidadesPipeline(Pipeline):
    """Regiões, UFs e municípios: a referência territorial de todas as outras fontes."""

    fonte = Fonte.IBGE_LOCALIDADES

    def extrair(self) -> list[Path]:
        destino = self.pasta_bruta / "ibge" / "localidades_municipios.json"
        obter_json(catalogo.IBGE_LOCALIDADES_MUNICIPIOS, destino)
        return [destino]

    def transformar(self, origem: list[Path]) -> DadosTransformados:
        conteudo = _ler_json(origem[0])
        tabelas = ibge.localidades(conteudo)
        descartes = Descartes()
        tabelas["municipios"] = remover_duplicatas(tabelas["municipios"], ["codigo"], descartes)
        return DadosTransformados(tabelas, linhas_lidas=len(conteudo), descartes=descartes)

    def carregar(self, dados: DadosTransformados) -> ResultadoCarga:
        # Sem remoção: apagar um município apagaria (ou bloquearia) seus indicadores.
        return (
            sincronizar(Regiao, para_registros(dados.tabelas["regioes"]), campos_unicos=["codigo"])
            + sincronizar(UF, para_registros(dados.tabelas["ufs"]), campos_unicos=["codigo"])
            + sincronizar(Municipio, para_registros(dados.tabelas["municipios"]), campos_unicos=["codigo"])
        )


class MalhasPipeline(Pipeline):
    """Contornos dos municípios (GeoJSON) para o mapa."""

    fonte = Fonte.IBGE_MALHAS

    def extrair(self) -> list[Path]:
        destino = self.pasta_bruta / "ibge" / "malha_municipios_br.geojson"
        obter_json(catalogo.IBGE_MALHA_MUNICIPIOS, destino)
        return [destino]

    def transformar(self, origem: list[Path]) -> DadosTransformados:
        contornos = ibge.malha(_ler_json(origem[0])).rename(columns={"codigo": "municipio_id"})
        descartes = Descartes()
        lidas = len(contornos)
        contornos = manter_municipios_existentes(contornos, descartes)
        contornos = remover_duplicatas(contornos, ["municipio_id"], descartes)
        return DadosTransformados({"contornos": contornos}, linhas_lidas=lidas, descartes=descartes)

    def carregar(self, dados: DadosTransformados) -> ResultadoCarga:
        return sincronizar(
            ContornoMunicipio,
            para_registros(dados.tabelas["contornos"]),
            campos_unicos=["municipio"],
            escopo=Q(),
        )


class _PipelineSidra(Pipeline):
    """Base das séries do SIDRA: uma consulta por período, guardada em data/raw."""

    tabelas_sidra: tuple[catalogo.TabelaSidra, ...] = ()
    # "..." do SIDRA: município ainda não instalado no ano (ausência legítima).
    motivos_esperados = frozenset({"valor_indisponivel_na_fonte"})

    def extrair(self) -> list[Path]:
        arquivos = []
        for tabela in self.tabelas_sidra:
            periodos = obter_json(catalogo.SIDRA_PERIODOS.format(tabela=tabela.tabela))
            for periodo in sorted(p["id"] for p in periodos):
                destino = self.pasta_bruta / "ibge" / "sidra" / tabela.nome / f"{periodo}.json"
                obter_json(catalogo.url_sidra(tabela, periodo), destino)
                arquivos.append(destino)
        return arquivos

    def _serie(self, origem: list[Path], tabela: catalogo.TabelaSidra, descartes: Descartes):
        arquivos = [a for a in origem if a.parent.name == tabela.nome]
        df = ibge.sidra([_ler_json(a) for a in arquivos])
        lidas = len(df)
        descartes.registrar(df[df["valor"].isna()], "valor_indisponivel_na_fonte")
        df = df[df["valor"].notna()].rename(columns={"codigo": "municipio_id"})
        df = manter_municipios_existentes(df, descartes)
        return remover_duplicatas(df, ["municipio_id", "ano"], descartes), lidas


class PopulacaoPipeline(_PipelineSidra):
    """
    População residente: estimativas anuais (tabela 6579) e Censo 2022 (4709).

    Anos sem estimativa (2007, 2010, 2023) ficam sem valor: não há interpolação
    (docs/decisoes/004).
    """

    fonte = Fonte.IBGE_POPULACAO
    tabelas_sidra = (catalogo.SIDRA_POPULACAO_ESTIMADA, catalogo.SIDRA_POPULACAO_CENSO)

    def transformar(self, origem: list[Path]) -> DadosTransformados:
        descartes = Descartes()
        estimativas, lidas_e = self._serie(origem, catalogo.SIDRA_POPULACAO_ESTIMADA, descartes)
        censo, lidas_c = self._serie(origem, catalogo.SIDRA_POPULACAO_CENSO, descartes)
        estimativas = estimativas.assign(fonte=FontePopulacao.ESTIMATIVA)
        censo = censo.assign(fonte=FontePopulacao.CENSO)
        # Se o mesmo ano tiver estimativa e Censo, vale o Censo.
        estimativas = estimativas[~estimativas["ano"].isin(censo["ano"].unique())]
        populacao = pd.concat([estimativas, censo], ignore_index=True)
        populacao["populacao"] = populacao["valor"].astype("int64")
        return DadosTransformados(
            {"populacao": populacao[["municipio_id", "ano", "populacao", "fonte"]]},
            linhas_lidas=lidas_e + lidas_c,
            descartes=descartes,
        )

    def carregar(self, dados: DadosTransformados) -> ResultadoCarga:
        return sincronizar(
            PopulacaoMunicipio,
            para_registros(dados.tabelas["populacao"]),
            campos_unicos=["municipio", "ano"],
            escopo=Q(),
        )


class PibPipeline(_PipelineSidra):
    """PIB a preços correntes (tabela 5938), convertido de mil reais para reais."""

    fonte = Fonte.IBGE_PIB
    tabelas_sidra = (catalogo.SIDRA_PIB,)

    def transformar(self, origem: list[Path]) -> DadosTransformados:
        descartes = Descartes()
        pib, lidas = self._serie(origem, catalogo.SIDRA_PIB, descartes)
        nao_positivo = pib["valor"] <= 0
        descartes.registrar(pib[nao_positivo], "pib_nao_positivo")
        pib = pib[~nao_positivo].assign(pib=lambda d: (d["valor"] * 1000).round().astype("int64"))
        return DadosTransformados(
            {"pib": pib[["municipio_id", "ano", "pib"]]}, linhas_lidas=lidas, descartes=descartes
        )

    def carregar(self, dados: DadosTransformados) -> ResultadoCarga:
        return sincronizar(
            PibMunicipio,
            para_registros(dados.tabelas["pib"]),
            campos_unicos=["municipio", "ano"],
            escopo=Q(),
        )
