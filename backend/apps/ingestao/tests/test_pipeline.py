"""
Testes da estrutura comum dos pipelines, com um pipeline de exemplo que não
acessa a rede: registro da execução, pulo quando a origem não mudou,
descartes salvos em arquivo e registro de falhas.
"""

import pandas as pd
import pytest
from django.db.models import Q

from apps.ingestao.carga import sincronizar
from apps.ingestao.models import ExecucaoIngestao, Fonte, SituacaoExecucao
from apps.ingestao.pipeline import DadosTransformados, Descartes, ErroDeQualidade, Pipeline
from apps.ingestao.transformacoes.comum import para_registros
from apps.socioeconomico.models import FontePopulacao, PopulacaoMunicipio

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def pasta_de_dados_temporaria(settings, tmp_path):
    settings.DATA_DIR = tmp_path


class PipelineDeExemplo(Pipeline):
    fonte = Fonte.IBGE_POPULACAO
    motivos_esperados = frozenset({"populacao_nao_positiva"})

    def __init__(self, conteudo: str, linhas: list[dict], falhar: bool = False, **opcoes):
        super().__init__(**opcoes)
        self.conteudo, self.linhas, self.falhar = conteudo, linhas, falhar

    def extrair(self):
        arquivo = self.pasta_bruta / "exemplo.txt"
        arquivo.parent.mkdir(parents=True, exist_ok=True)
        arquivo.write_text(self.conteudo)
        return [arquivo]

    def transformar(self, origem):
        if self.falhar:
            raise ValueError("planilha com formato inesperado")
        df = pd.DataFrame(self.linhas)
        descartes = Descartes()
        negativa = df["populacao"] <= 0
        descartes.registrar(df[negativa], "populacao_nao_positiva")
        return DadosTransformados({"populacao": df[~negativa]}, linhas_lidas=len(df), descartes=descartes)

    def carregar(self, dados):
        return sincronizar(
            PopulacaoMunicipio,
            para_registros(dados.tabelas["populacao"]),
            campos_unicos=["municipio", "ano"],
            escopo=Q(),
        )


@pytest.fixture
def linhas(recife):
    base = {"municipio_id": recife.pk, "fonte": FontePopulacao.ESTIMATIVA}
    return [{**base, "ano": 2024, "populacao": 1_587_707}, {**base, "ano": 2025, "populacao": -5}]


def test_execucao_bem_sucedida_registra_contagens_e_descartes(linhas, tmp_path):
    execucao = PipelineDeExemplo("v1", linhas).executar()

    assert execucao.situacao == SituacaoExecucao.SUCESSO
    assert execucao.finalizada_em is not None
    assert (execucao.linhas_lidas, execucao.linhas_inseridas, execucao.linhas_descartadas) == (2, 1, 1)
    assert execucao.descartes_por_motivo == {"populacao_nao_positiva": 1}
    assert len(execucao.hash_arquivo) == 64
    # Os descartes ficam salvos, com o motivo, para análise.
    arquivo = tmp_path / "processed" / "descartes" / f"ibge_populacao_{execucao.pk}.csv"
    assert pd.read_csv(arquivo)["motivo_descarte"].tolist() == ["populacao_nao_positiva"]


def test_origem_igual_a_da_ultima_carga_e_pulada(linhas):
    PipelineDeExemplo("v1", linhas).executar()

    segunda = PipelineDeExemplo("v1", linhas).executar()

    assert segunda.situacao == SituacaoExecucao.SEM_ALTERACOES
    assert segunda.linhas_inseridas == segunda.linhas_atualizadas == 0


def test_forcar_recarrega_mesmo_sem_mudanca(linhas):
    PipelineDeExemplo("v1", linhas).executar()

    segunda = PipelineDeExemplo("v1", linhas, forcar=True).executar()

    assert segunda.situacao == SituacaoExecucao.SUCESSO
    assert (segunda.linhas_inseridas, segunda.linhas_atualizadas) == (0, 1)


def test_origem_alterada_e_carregada(linhas):
    PipelineDeExemplo("v1", linhas).executar()

    segunda = PipelineDeExemplo("v2", linhas).executar()

    assert segunda.situacao == SituacaoExecucao.SUCESSO


def test_descartes_inesperados_acima_do_limite_interrompem_a_carga(recife, tmp_path, monkeypatch):
    """Simula uma mudança de formato na fonte: 1 de 2 linhas (50%) descartada."""
    monkeypatch.setattr(PipelineDeExemplo, "motivos_esperados", frozenset())
    base = {"municipio_id": recife.pk, "fonte": FontePopulacao.ESTIMATIVA}
    linhas = [{**base, "ano": 2024, "populacao": 1_587_707}, {**base, "ano": 2025, "populacao": -5}]

    with pytest.raises(ErroDeQualidade, match="motivos inesperados"):
        PipelineDeExemplo("v1", linhas).executar()

    assert PopulacaoMunicipio.objects.count() == 0  # nada foi gravado
    execucao = ExecucaoIngestao.objects.get()
    assert execucao.situacao == SituacaoExecucao.FALHA
    assert (tmp_path / "processed" / "descartes" / f"ibge_populacao_{execucao.pk}.csv").exists()


def test_descartes_esperados_nao_contam_para_o_limite(recife, monkeypatch):
    monkeypatch.setattr(PipelineDeExemplo, "motivos_esperados", frozenset({"populacao_nao_positiva"}))
    base = {"municipio_id": recife.pk, "fonte": FontePopulacao.ESTIMATIVA}
    linhas = [{**base, "ano": 2024, "populacao": 1_587_707}, {**base, "ano": 2025, "populacao": -5}]

    assert PipelineDeExemplo("v1", linhas).executar().situacao == SituacaoExecucao.SUCESSO


def test_falha_e_registrada_e_nada_e_gravado(linhas):
    with pytest.raises(ValueError, match="formato inesperado"):
        PipelineDeExemplo("v1", linhas, falhar=True).executar()

    execucao = ExecucaoIngestao.objects.get()
    assert execucao.situacao == SituacaoExecucao.FALHA
    assert "planilha com formato inesperado" in execucao.mensagem_erro
    assert PopulacaoMunicipio.objects.count() == 0
