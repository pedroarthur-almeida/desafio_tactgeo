# ADR 002 – PostgreSQL como único banco, em Docker

**Status:** aceita · **Etapa:** 1

## Contexto

O enunciado pede armazenamento em banco de dados, com integridade nas
reexecuções da ingestão e eficiência nas consultas e agregações.

## Decisão

- Usar **PostgreSQL 18** como **único** banco de dados, em desenvolvimento e
  nos testes automatizados. O SQLite não é usado em nenhum momento.
- Executar o PostgreSQL em **Docker**, definido no `docker-compose.yml`.

## Motivos

- **Integridade:** restrições de unicidade compostas (por exemplo, município +
  ano) e chaves estrangeiras garantem, no próprio banco, que reexecutar a
  ingestão não gere duplicatas.
- **Carga idempotente:** o PostgreSQL suporta `INSERT ... ON CONFLICT`
  (*upsert*), usado pelo Django em `bulk_create(update_conflicts=True)`.
- **Agregações:** bom desempenho em `GROUP BY`, médias e somas, que a API usará
  para os indicadores agregados.
- **Mesmo banco em todo lugar:** rodar os testes no mesmo banco usado pela
  aplicação evita diferenças de comportamento entre bancos (tipos, ordenação,
  restrições).
- **Docker:** quem for avaliar o projeto não precisa instalar o PostgreSQL;
  basta `docker compose up`. Também é um dos diferenciais do enunciado.

## Alternativas consideradas

- **SQLite:** não precisa de servidor, mas tem suporte limitado a tipos e a
  operações concorrentes, e testar em um banco diferente do real pode esconder
  erros.
- **PostgreSQL instalado no Windows:** funcionaria, mas cada pessoa teria que
  instalar e configurar o banco manualmente.

## Consequências

- Docker é pré-requisito para rodar o projeto (ou um PostgreSQL acessível,
  configurado pelo `.env`).
- O usuário do banco precisa de permissão para criar bancos, pois o executor de
  testes cria um banco temporário. O usuário criado pelo container tem essa
  permissão.
- Os dados ficam em um volume nomeado do Docker (`pgdata`): sobrevivem a
  `docker compose down` e só são apagados com `docker compose down -v`.
