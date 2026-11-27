import pytest
from django.core.cache import cache
from django.core.management import call_command

from apps.ingestao.models import ExecucaoIngestao, SituacaoExecucao

pytestmark = pytest.mark.django_db


def test_execucoes_nao_expoem_detalhes_internos(cliente, base_da_api):
    execucao = cliente.get("/api/v1/ingestao/execucoes/", {"situacao": "FALHA"}).json()["resultados"][0]

    assert execucao["fonte"] == "INEP_IDEB_OFICIAL"
    assert execucao["correcoes_na_origem"] == ["coluna 78: X -> Y"]
    assert "mensagem_erro" not in execucao  # rastro do erro
    assert "parametros" not in execucao  # caminhos de arquivos do servidor


def test_status_informa_banco_e_ultima_atualizacao(cliente, base_da_api):
    sucesso = ExecucaoIngestao.objects.create(fonte="IBGE_PIB")
    sucesso.situacao, sucesso.finalizada_em = SituacaoExecucao.SUCESSO, sucesso.iniciada_em
    sucesso.save()

    dados = cliente.get("/api/v1/status/").json()

    assert (dados["api"], dados["banco"]) == ("ok", "ok")
    assert dados["ultima_atualizacao"]["IBGE_PIB"] is not None
    assert dados["ultima_atualizacao"]["INEP_IDEB_OFICIAL"] is None  # só houve falha


def test_ingestao_com_dados_novos_limpa_o_cache(settings, monkeypatch, db):
    settings.CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
    cache.set("resumo:PE:", {"desatualizado": True})

    class PipelineFalso:
        def __init__(self, **opcoes):
            pass

        def executar(self):
            execucao = ExecucaoIngestao.objects.create(fonte="IBGE_PIB")
            execucao.situacao, execucao.finalizada_em = SituacaoExecucao.SUCESSO, execucao.iniciada_em
            execucao.save()
            return execucao

    monkeypatch.setattr("apps.ingestao.management.commands.ingerir.PIPELINES", {"IBGE_PIB": PipelineFalso})
    call_command("ingerir", "IBGE_PIB")

    assert cache.get("resumo:PE:") is None
