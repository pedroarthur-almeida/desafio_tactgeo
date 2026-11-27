# ADR 001: Stack

Status: aceita · 25/11/2026

## Contexto

A aplicação tem quatro partes: ingestão de arquivos e APIs públicas, banco
relacional, API REST e dashboard web.

## Decisão

- Backend: Python, Django 6.1 e Django REST Framework.
- ETL: comando de gerenciamento do Django (`manage.py ingerir`), com pandas.
- Frontend: React com TypeScript, criado com Vite.

## Justificativa

- ETL e API usam os mesmos models e as mesmas restrições de integridade; não
  existe um segundo acesso ao banco.
- O DRF cobre serialização, validação, paginação e tratamento de erros, e se
  integra com `django-filter` e `drf-spectacular`.
- O pandas lê `.xlsx` e `.csv` e cobre a limpeza e a conversão do formato
  largo para o longo.
- O TypeScript tipa o contrato com a API.

## Alternativas descartadas

- FastAPI: sem ORM, migrations e admin integrados.
- ETL fora do Django (SQLAlchemy): duplica o esquema e as regras.
- Streamlit ou Dash: pouco controle sobre layout e identidade visual.

## Consequências

- O ETL depende do projeto Django.
- O frontend é desacoplado e só se comunica com a API.
