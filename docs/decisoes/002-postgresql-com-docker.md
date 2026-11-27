# 002. PostgreSQL como único banco, em Docker

Aceita em 25/11/2026.

## Contexto

O enunciado pede armazenamento em banco, integridade quando a ingestão roda
de novo e eficiência nas consultas e agregações.

## Decisão

PostgreSQL 18 como único banco, em desenvolvimento e nos testes, rodando em
Docker pelo `docker-compose.yml`. SQLite não é usado em nenhum momento.

## Por quê

Restrições de unicidade compostas e chaves estrangeiras garantem no próprio
banco que reexecutar a ingestão não gera duplicatas. O PostgreSQL também tem
`INSERT ... ON CONFLICT`, que o Django usa em
`bulk_create(update_conflicts=True)` para a carga idempotente.

Rodar os testes no mesmo banco da aplicação evita diferenças de
comportamento entre bancos (tipos, ordenação, restrições).

Com Docker, quem for rodar o projeto não precisa instalar nem configurar o
PostgreSQL.

## Alternativas

- SQLite: dispensa servidor, mas tem suporte limitado a tipos e concorrência,
  e testar num banco diferente do real esconde erros.
- PostgreSQL instalado direto na máquina: funciona, mas cada pessoa teria de
  instalar e configurar o banco.

## Consequências

Docker passa a ser pré-requisito (ou um PostgreSQL acessível, configurado no
`.env`). O usuário do banco precisa de permissão para criar bancos, porque o
pytest cria um banco temporário; o usuário criado pelo container já tem. Os
dados ficam no volume `pgdata` e só somem com `docker compose down -v`.
