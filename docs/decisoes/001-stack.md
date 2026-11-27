# 001. Stack: Django, Django REST Framework e React

Aceita em 25/11/2026.

## Contexto

O enunciado deixa as tecnologias livres, desde que atendam ao ETL, ao banco,
à API REST e ao dashboard. A vaga pede React, Django e API REST.

## Decisão

Backend em Python com Django e Django REST Framework. O ETL roda como comando
do próprio Django (`manage.py ingerir`), com pandas nas transformações. O
frontend é React com TypeScript, criado com Vite.

## Por quê

O Django traz ORM, migrations, admin e comandos de gerenciamento. Com o ETL
dentro do projeto, ele grava pelos mesmos models da API, com as mesmas
regras de integridade, em vez de manter um segundo acesso ao banco.

O DRF é o padrão para APIs REST em Django e já resolve serialização,
validação, paginação e tratamento de erros, além de se integrar com
`django-filter` e `drf-spectacular` (OpenAPI).

O pandas lê planilhas e CSVs direto e tem o que é preciso para a limpeza:
duplicatas, ausentes, conversão do formato largo para o longo.

No frontend, TypeScript reduz erros na integração com a API, e o Vite é hoje
a forma padrão de começar um projeto React.

## Alternativas

- FastAPI: mais leve, mas sem ORM, migrations nem admin; essas peças teriam
  de ser montadas à parte.
- ETL separado do Django, com SQLAlchemy: duplicaria a definição das tabelas e
  das regras.
- Streamlit ou Dash no dashboard: mais rápidos de montar, mas com pouco
  controle sobre identidade visual e navegação, e fora da stack da vaga.

## Consequências

O ETL depende do projeto Django para rodar, o que é aceitável porque ele
existe para alimentar a mesma aplicação. O frontend é uma aplicação separada,
que só conversa com a API.
