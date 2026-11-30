"""
Testes do comportamento comum da API: somente leitura, formato de erro,
cabeçalhos de segurança, CORS, documentação, compressão, revalidação e limite
de requisições.
"""

import pytest
from django.conf import settings
from rest_framework.test import APIRequestFactory

from apps.core.api import tratar_erro

pytestmark = pytest.mark.django_db


@pytest.mark.parametrize("metodo", ["post", "put", "patch", "delete"])
def test_api_e_somente_leitura(cliente, base_da_api, metodo):
    resposta = getattr(cliente, metodo)("/api/v1/municipios/2611606/")

    assert resposta.status_code == 405
    assert resposta.json()["erro"]["codigo"] == "metodo_nao_permitido"


def test_respostas_comprimidas_e_revalidadas_pelo_etag(cliente, base_da_api):
    # O GZipMiddleware só comprime respostas com mais de 200 bytes: a tabela por
    # município, com dezenas de campos por linha, passa disso com folga.
    url = "/api/v1/indicadores/municipios/?ano=2025"
    primeira = cliente.get(url, HTTP_ACCEPT_ENCODING="gzip")
    de_novo = cliente.get(url, HTTP_ACCEPT_ENCODING="gzip", HTTP_IF_NONE_MATCH=primeira["ETag"])

    assert primeira["Content-Encoding"] == "gzip"
    assert "no-cache" in primeira["Cache-Control"]
    assert de_novo.status_code == 304
    assert de_novo.content == b""


def test_parametro_invalido_responde_400_no_formato_padrao(cliente, base_da_api):
    resposta = cliente.get("/api/v1/ideb/municipios/", {"ano": "abc"})

    assert resposta.status_code == 400
    erro = resposta.json()["erro"]
    assert erro["status"] == 400
    assert erro["codigo"] == "parametros_invalidos"
    assert "ano" in erro["detalhes"]


def test_recurso_inexistente_responde_404_no_formato_padrao(cliente, base_da_api):
    resposta = cliente.get("/api/v1/municipios/9999999/")

    assert resposta.status_code == 404
    assert resposta.json()["erro"]["codigo"] == "nao_encontrado"


def test_rota_inexistente_da_api_responde_json(cliente, db):
    resposta = cliente.get("/api/v1/nao-existe/")

    assert resposta.status_code == 404
    assert resposta.json()["erro"]["codigo"] == "rota_nao_encontrada"


def test_erro_inesperado_nao_expoe_detalhes_internos():
    requisicao = APIRequestFactory().get("/api/v1/qualquer/")

    resposta = tratar_erro(RuntimeError("senha=123 no rastro"), {"request": requisicao})

    assert resposta.status_code == 500
    assert resposta.data == {
        "erro": {"status": 500, "codigo": "erro_interno", "mensagem": "Erro interno. A falha foi registrada."}
    }


def test_cabecalhos_de_seguranca_nas_respostas(cliente, db):
    resposta = cliente.get("/api/v1/status/")

    assert resposta["X-Frame-Options"] == "DENY"
    assert resposta["X-Content-Type-Options"] == "nosniff"
    assert "default-src 'self'" in resposta["Content-Security-Policy"]


def test_cors_libera_apenas_a_origem_do_dashboard(cliente, db):
    permitida = cliente.get("/api/v1/status/", HTTP_ORIGIN="http://localhost:5173")
    desconhecida = cliente.get("/api/v1/status/", HTTP_ORIGIN="http://site-qualquer.com")

    assert permitida["Access-Control-Allow-Origin"] == "http://localhost:5173"
    assert "Access-Control-Allow-Origin" not in desconhecida


def test_documentacao_e_esquema_disponiveis(cliente, db):
    assert cliente.get("/api/schema/").status_code == 200
    documentacao = cliente.get("/api/docs/")
    assert documentacao.status_code == 200
    # A documentação tem uma CSP própria; o resto do site segue a rígida.
    assert "'unsafe-inline'" in documentacao["Content-Security-Policy"]


def test_limite_de_requisicoes_configurado_em_producao():
    from config.settings import base

    assert "rest_framework.throttling.AnonRateThrottle" in base.REST_FRAMEWORK["DEFAULT_THROTTLE_CLASSES"]
    assert base.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]["anon"]


def test_api_sem_autenticacao_nem_sessao():
    assert settings.REST_FRAMEWORK["DEFAULT_AUTHENTICATION_CLASSES"] == []


def test_paginacao_padrao(cliente, base_da_api):
    dados = cliente.get("/api/v1/municipios/", {"por_pagina": 2}).json()

    assert dados["total"] == 3
    assert dados["paginas"] == 2
    assert len(dados["resultados"]) == 2
    assert dados["proxima"] is not None
