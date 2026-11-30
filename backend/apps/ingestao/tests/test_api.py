from datetime import timedelta

import pytest
from django.core.cache import cache
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import connections
from django.utils import timezone

from apps.ingestao.models import ExecucaoIngestao, SituacaoExecucao
from apps.ingestao.trava import CHAVE_DA_TRAVA
from apps.ingestao.versao import chave_versionada
from apps.territorios.selectors import contornos_geojson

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


def test_status_lista_so_cargas_em_andamento_recentes(cliente, db):
    agora = ExecucaoIngestao.objects.create(fonte="INEP_CENSO_ESCOLAR")
    interrompida = ExecucaoIngestao.objects.create(fonte="IBGE_PIB")
    # iniciada_em tem auto_now_add: a data antiga só entra por update.
    ExecucaoIngestao.objects.filter(pk=interrompida.pk).update(iniciada_em=timezone.now() - timedelta(days=1))

    dados = cliente.get("/api/v1/status/").json()

    assert dados["em_andamento"] == [agora.fonte]
    assert dados["ultima_atualizacao"]["INEP_CENSO_ESCOLAR"] is None


def test_resposta_em_cache_deixa_de_valer_quando_uma_fonte_termina(settings, db):
    """O que foi guardado durante uma carga (vazio ou incompleto) não volta depois dela."""
    settings.CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
    cache.set(chave_versionada("contornos:PE"), {"guardado_durante_a_carga": True})
    assert contornos_geojson("PE") == {"guardado_durante_a_carga": True}

    # A fonte termina sem que ninguém limpe o cache (carga interrompida depois dela).
    execucao = ExecucaoIngestao.objects.create(fonte="IBGE_MALHAS")
    execucao.situacao, execucao.finalizada_em = SituacaoExecucao.SUCESSO, execucao.iniciada_em
    execucao.save()

    assert contornos_geojson("PE") == {"type": "FeatureCollection", "features": []}


@pytest.mark.django_db(transaction=True)
def test_duas_cargas_ao_mesmo_tempo_nao_acontecem():
    """Com a trava tomada por outra conexão (o agendador), o comando recusa e não carrega nada."""
    outra = connections.create_connection("default")
    try:
        with outra.cursor() as cursor:
            cursor.execute("SELECT pg_advisory_lock(%s)", [CHAVE_DA_TRAVA])
        with pytest.raises(CommandError, match="Já há uma carga dos dados em andamento"):
            call_command("ingerir", "IBGE_PIB")
        assert not ExecucaoIngestao.objects.exists()
    finally:
        outra.close()  # fechar a conexão solta a trava, como quando um processo morre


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
