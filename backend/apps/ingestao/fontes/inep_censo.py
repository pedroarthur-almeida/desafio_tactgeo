"""Pipeline do Censo Escolar (INEP): escolas, dados anuais e resumo por município."""

from pathlib import Path

import pandas as pd
from django.db.models import Q

from apps.educacao.choices import Dependencia, Localizacao
from apps.educacao.models import CensoEscola, Escola, ResumoCensoMunicipio

from .. import catalogo
from ..carga import ResultadoCarga, sincronizar
from ..download import baixar_arquivo
from ..models import Fonte
from ..pipeline import DadosTransformados, Descartes, Pipeline
from ..transformacoes import censo
from ..transformacoes.comum import para_registros
from .base import manter_municipios_existentes, remover_duplicatas

TAMANHO_MAXIMO_DO_NOME = Escola._meta.get_field("nome").max_length


class CensoEscolarPipeline(Pipeline):
    """
    Microdados do Censo Escolar de 2021 a 2025 (ou dos anos informados).

    Grava o cadastro das escolas, os dados de cada escola em cada ano e o
    resumo por município, ano e rede, recalculado a partir dos dados das escolas.
    """

    fonte = Fonte.INEP_CENSO_ESCOLAR
    # Escolas paralisadas/extintas são filtradas por desenho (sem dados de matrícula).
    motivos_esperados = frozenset({"escola_nao_esta_em_atividade"})

    def __init__(self, *, anos: list[int] | None = None, **opcoes):
        super().__init__(**opcoes)
        self.anos = sorted(anos or catalogo.CENSO_ESCOLAR_ANOS)

    def parametros(self) -> dict:
        return {"anos": self.anos}

    def extrair(self) -> list[Path]:
        return [
            baixar_arquivo(
                catalogo.url_censo_escolar(ano),
                self.pasta_bruta / "inep" / "censo_escolar" / f"microdados_censo_escolar_{ano}.zip",
                substituir=self.atualizar_arquivos,
            )
            for ano in self.anos
        ]

    def transformar(self, origem: list[Path]) -> DadosTransformados:
        descartes, tabelas, lidas, cadastros = Descartes(), {}, 0, []
        for ano, caminho in zip(self.anos, origem, strict=True):
            bruto = censo.ler_microdados(caminho)
            lidas += len(bruto)
            nao_ativas = bruto["TP_SITUACAO_FUNCIONAMENTO"] != censo.SITUACAO_EM_ATIVIDADE
            descartes.registrar(
                bruto.loc[nao_ativas, ["CO_ENTIDADE", "TP_SITUACAO_FUNCIONAMENTO"]].assign(ano=ano),
                "escola_nao_esta_em_atividade",
            )

            escolas = self._validar(censo.escolas_em_atividade(bruto, ano), descartes)
            cadastros.append(escolas[["escola_id", "nome", "municipio_id", "ano"]])
            tabelas[f"censo_{ano}"] = escolas.drop(columns=["nome", "municipio_id"])
            tabelas[f"resumo_{ano}"] = censo.resumo_por_municipio(escolas)

        # Cadastro: uma linha por escola, com o nome e o município do ano mais recente.
        cadastro = pd.concat(cadastros).sort_values("ano").drop_duplicates("escola_id", keep="last")
        tabelas["escolas"] = cadastro.drop(columns="ano").rename(columns={"escola_id": "codigo"})
        return DadosTransformados(tabelas, linhas_lidas=lidas, descartes=descartes)

    def _validar(self, escolas: pd.DataFrame, descartes: Descartes) -> pd.DataFrame:
        sem_infraestrutura = escolas[censo.COLUNAS_INFRAESTRUTURA].isna().any(axis=1)
        descartes.registrar(escolas[sem_infraestrutura], "infraestrutura_nao_informada")
        escolas = escolas[~sem_infraestrutura]

        codigo_invalido = ~escolas["dependencia"].isin(Dependencia.values) | ~escolas["localizacao"].isin(
            Localizacao.values
        )
        descartes.registrar(escolas[codigo_invalido], "dependencia_ou_localizacao_invalida")
        escolas = escolas[~codigo_invalido]

        negativa = (escolas[censo.COLUNAS_QUANTIDADE] < 0).any(axis=1).fillna(False)
        descartes.registrar(escolas[negativa], "quantidade_negativa")
        escolas = escolas[~negativa]

        escolas = manter_municipios_existentes(escolas, descartes)
        escolas = remover_duplicatas(escolas, ["escola_id", "ano"], descartes)

        escolas = escolas.copy()
        escolas[censo.COLUNAS_INFRAESTRUTURA] = escolas[censo.COLUNAS_INFRAESTRUTURA].astype(bool)
        escolas["nome"] = escolas["nome"].str.slice(0, TAMANHO_MAXIMO_DO_NOME)
        return escolas

    def carregar(self, dados: DadosTransformados) -> ResultadoCarga:
        # Sem remoção no cadastro: uma escola de um ano não carregado agora continua válida.
        resultado = sincronizar(Escola, para_registros(dados.tabelas["escolas"]), campos_unicos=["codigo"])
        for ano in self.anos:
            resultado += sincronizar(
                CensoEscola,
                para_registros(dados.tabelas[f"censo_{ano}"]),
                campos_unicos=["escola", "ano"],
                escopo=Q(ano=ano),
            )
            resultado += sincronizar(
                ResumoCensoMunicipio,
                para_registros(dados.tabelas[f"resumo_{ano}"]),
                campos_unicos=["municipio", "ano", "rede"],
                escopo=Q(ano=ano),
            )
        return resultado
