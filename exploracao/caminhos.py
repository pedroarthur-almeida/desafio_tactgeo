"""
Caminhos usados pelos scripts de exploração.

A pasta de dados vem da variável DATA_DIR (lida do ambiente ou do .env da raiz).
Sem ela, usa a pasta data/ do repositório.
"""

import os
from pathlib import Path

import environ

RAIZ = Path(__file__).resolve().parent.parent

environ.Env.read_env(RAIZ / ".env")

DATA_DIR = Path(os.environ.get("DATA_DIR") or RAIZ / "data").expanduser().resolve()
RAW = DATA_DIR / "raw"
