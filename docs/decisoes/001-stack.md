# ADR 001 – Stack: Django + Django REST Framework e React

**Status:** aceita · **Etapa:** 1

## Contexto

O enunciado deixa a escolha das tecnologias livre, desde que coerente com os
requisitos: ETL, banco de dados, API REST e dashboard interativo. A vaga
pede conhecimento em React, Django e API REST.

## Decisão

- **Backend:** Python com **Django** e **Django REST Framework (DRF)**.
- **ETL:** comandos de gerenciamento do Django (`manage.py ingest_...`) usando
  **pandas** para as transformações.
- **Frontend:** **React** com **TypeScript**, criado com **Vite**.

## Motivos

- **Django** fornece ORM, migrations, admin e um sistema de comandos prontos.
  O ETL pode usar os mesmos models da API, com as mesmas regras de
  integridade, em vez de manter um segundo acesso ao banco.
- **DRF** é o padrão para APIs REST em Django: serialização, validação,
  paginação e tratamento de erros já resolvidos, além de integração com
  `django-filter` (filtros) e `drf-spectacular` (documentação OpenAPI).
- **pandas** lê diretamente planilhas e CSVs e oferece as operações de limpeza
  necessárias (remoção de duplicatas, tratamento de ausentes, conversão do
  formato largo para longo).
- **React + TypeScript** atende ao requisito de dashboard interativo. A
  tipagem reduz erros na integração com a API. O **Vite** é a forma de criar
  projetos React recomendada atualmente, com servidor de desenvolvimento rápido.
- É a stack da vaga.

## Alternativas consideradas

- **FastAPI:** mais leve para APIs, mas não traz ORM, migrations nem admin
  integrados; seria preciso montar essas peças à parte.
- **Script de ETL separado do Django** (por exemplo, com SQLAlchemy): duplicaria
  a definição das tabelas e das regras de integridade.
- **Dashboard em Streamlit ou Dash:** mais rápido de montar, mas oferece menos
  controle sobre identidade visual e navegação, e foge da stack da vaga.

## Consequências

- O ETL depende do projeto Django para rodar. Isso é aceitável porque ele
  existe para alimentar a mesma aplicação.
- O frontend é uma aplicação separada que consome a API; os dois são
  desenvolvidos e executados de forma independente.
