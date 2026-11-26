"""
Testes das configurações de segurança.

Garantem que os padrões seguros não sejam desfeitos por engano em uma
alteração futura (ver docs/decisoes/007-seguranca.md).
"""

import importlib

import pytest
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured


def carregar_producao(monkeypatch, **variaveis):
    for nome, valor in variaveis.items():
        monkeypatch.setenv(nome, valor)
    import config.settings.production as producao

    return importlib.reload(producao)


def test_debug_desligado_fora_do_desenvolvimento():
    assert settings.DEBUG is False


def test_banco_e_postgresql():
    assert settings.DATABASES["default"]["ENGINE"] == "django.db.backends.postgresql"


def test_cabecalhos_de_seguranca_ativos():
    assert "django.middleware.csp.ContentSecurityPolicyMiddleware" in settings.MIDDLEWARE
    assert settings.X_FRAME_OPTIONS == "DENY"
    assert settings.SECURE_CONTENT_TYPE_NOSNIFF is True


def test_producao_exige_allowed_hosts(monkeypatch):
    monkeypatch.delenv("DJANGO_ALLOWED_HOSTS", raising=False)
    monkeypatch.setattr("environ.Env.read_env", lambda *args, **kwargs: None)

    with pytest.raises(ImproperlyConfigured):
        carregar_producao(monkeypatch)


def test_producao_usa_https_e_cookies_seguros_por_padrao(monkeypatch):
    for nome in ("DJANGO_SECURE_SSL_REDIRECT", "DJANGO_SECURE_COOKIES", "DJANGO_SECURE_HSTS_SECONDS"):
        monkeypatch.delenv(nome, raising=False)

    producao = carregar_producao(monkeypatch, DJANGO_ALLOWED_HOSTS="exemplo.gov.br")

    assert producao.DEBUG is False
    assert producao.ALLOWED_HOSTS == ["exemplo.gov.br"]
    assert producao.SECURE_SSL_REDIRECT is True
    assert producao.SESSION_COOKIE_SECURE is True
    assert producao.CSRF_COOKIE_SECURE is True
    assert producao.SECURE_HSTS_SECONDS > 0
