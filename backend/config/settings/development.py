"""Desenvolvimento local. Padrão do manage.py."""

from .base import *  # noqa: F403

DEBUG = True

# Em desenvolvimento os logs do banco podem ser ligados com
# DJANGO_LOG_LEVEL=DEBUG no .env, para inspecionar as consultas SQL.
