"""
Testes automatizados (usado pelo pytest; ver backend/pyproject.toml).

Usa o mesmo PostgreSQL da aplicação: o pytest-django cria um banco
temporário (test_<nome>) e o apaga ao final. Ver
docs/decisoes/002-postgresql-com-docker.md.
"""

from .base import *  # noqa: F403
from .base import LOGGING

DEBUG = False

# Hash de senha rápido: os testes criam usuários e não precisam de um
# algoritmo lento (que é o desejável em produção).
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]

# Menos ruído na saída dos testes, e nada gravado no arquivo de log da ingestão.
LOGGING["root"]["level"] = "WARNING"
LOGGING["loggers"]["apps.ingestao"] = {"handlers": ["console"], "level": "WARNING", "propagate": False}
