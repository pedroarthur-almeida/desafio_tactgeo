# 008. Testes, qualidade de código e CI

Aceita em 26/11/2026.

## Contexto

O enunciado lista testes automatizados como diferencial e avalia a qualidade
do código, da ingestão e da API. Testes deixados para o fim costumam não ser
escritos, e um repositório sem verificação automática depende de alguém
lembrar de rodar tudo antes de cada commit.

## Decisão

Os testes são escritos junto com cada parte: restrições do banco e
configurações de segurança na modelagem; transformações e reexecução sem
duplicar no ETL; endpoints, filtros, validação e erros na API; os componentes
principais no dashboard.

No backend, `pytest` e `pytest-django` rodando no PostgreSQL, com
`pytest-cov` para a cobertura. O Ruff faz lint e formatação, com as regras de
estilo, erros comuns, ordem de imports, Django e segurança (`S`, derivadas do
Bandit). No frontend, ESLint.

O GitHub Actions roda a cada push na `main` e a cada pull request:

1. lint e checagem de formatação;
2. checagem de que as migrations estão em dia com os models;
3. validação do esquema OpenAPI, sem aceitar avisos;
4. `check --deploy` com as configurações de produção, falhando em qualquer
   alerta;
5. testes com cobertura, contra um PostgreSQL 18.

A `DJANGO_SECRET_KEY` do CI é gerada a cada execução, então nenhuma chave
fica no arquivo do workflow. As credenciais do banco que aparecem lá são só do
PostgreSQL temporário do CI.

As dependências ficam em `requirements.txt` (aplicação) e
`requirements-dev.txt` (testes e qualidade).

## Alternativas

- `manage.py test` (unittest): funciona, mas o pytest tem fixtures mais
  simples, saída mais clara e o plugin de cobertura.
- SQLite nos testes: mais rápido, mas diferente do banco real
  ([ADR 002](002-postgresql-com-docker.md)).
- flake8, black e isort: três ferramentas para o que o Ruff faz sozinho, e
  mais devagar.
- Meta de 100% de cobertura: estimula testes sem valor. O foco é nas partes
  críticas: transformações, integridade e respostas da API.
- Deploy automático: não há servidor de destino, e o enunciado não pede
  publicação.

## Consequências

Cada pull request mostra se testes, lint e checagem de segurança passaram
antes do merge. Rodar os testes localmente exige o banco no ar
(`docker compose up -d`). Os scripts de `exploracao/` passam pelo lint, mas
não têm testes: servem para investigar os dados e não fazem parte da
aplicação.
