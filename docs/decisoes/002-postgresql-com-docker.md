# ADR 002: PostgreSQL como único banco, em Docker

Status: aceita · 25/11/2026

## Contexto

A carga precisa ser idempotente, com integridade garantida no banco, e as
consultas do dashboard agregam centenas de milhares de linhas.

## Decisão

- PostgreSQL 18 em todos os ambientes, inclusive nos testes. Sem SQLite.
- Banco em Docker, definido no `docker-compose.yml`.

## Justificativa

- Restrições de unicidade compostas e chaves estrangeiras impedem duplicatas
  na reexecução da carga.
- `INSERT ... ON CONFLICT`, usado pelo Django em
  `bulk_create(update_conflicts=True)`, permite o upsert.
- Testes no mesmo banco da aplicação evitam diferenças de tipos, ordenação e
  restrições.
- Docker dispensa instalação e configuração local do PostgreSQL.

## Alternativas descartadas

- SQLite: tipos e concorrência limitados; testar num banco diferente do real
  esconde erros.
- PostgreSQL instalado na máquina: configuração manual em cada ambiente.

## Consequências

- Docker é pré-requisito, ou um PostgreSQL acessível configurado no `.env`.
- O usuário do banco precisa poder criar bancos (o pytest cria um banco
  temporário). O usuário criado pelo container já tem essa permissão.
- Os dados ficam no volume `pgdata` e só são apagados com
  `docker compose down -v`.
