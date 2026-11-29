# ADR 008: Testes, qualidade de código e CI

## Contexto

Sem verificação automática, lint, migrations pendentes, configuração
insegura e regressões só aparecem quando alguém roda tudo manualmente.

## Decisão

- Testes escritos junto com cada parte: restrições do banco e configurações
  de segurança, transformações e reexecução do ETL, endpoints da API,
  componentes do dashboard.
- Backend: `pytest` e `pytest-django` no PostgreSQL, `pytest-cov` para
  cobertura.
- Lint e formatação: Ruff (estilo, erros comuns, imports, regras de Django e
  de segurança `S`). Frontend: ESLint.
- GitHub Actions a cada push na `main` e a cada pull request:
  1. lint e formatação;
  2. migrations em dia com os models;
  3. esquema OpenAPI válido, sem avisos;
  4. `check --deploy` com os settings de produção, falhando em qualquer
     alerta;
  5. testes com cobertura contra PostgreSQL 18;

  no frontend, ESLint, checagem de tipos, Vitest e build de produção; e um
  job que monta as imagens do backend e do dashboard, sobe banco, API e
  dashboard com o `.env.example` e confere se respondem
  ([ADR 013](013-docker-e-atualizacao-automatica.md),
  [ADR 014](014-desempenho-e-abas-do-dashboard.md)).
- `DJANGO_SECRET_KEY` do CI gerada a cada execução; nenhuma chave no
  workflow.
- Dependências separadas: `requirements.txt` (aplicação) e
  `requirements-dev.txt` (testes e qualidade).

## Alternativas descartadas

- `manage.py test` (unittest): fixtures menos práticas e sem plugin de
  cobertura equivalente.
- SQLite nos testes: diverge do banco real ([ADR 002](002-postgresql-com-docker.md)).
- flake8, black e isort: três ferramentas para o que o Ruff faz sozinho.
- Meta de 100% de cobertura: incentiva testes sem valor.
- Deploy automático: não há ambiente de destino.

## Consequências

- Pull requests mostram o resultado de testes, lint e checagem de segurança
  antes do merge.
- Testes locais exigem o banco no ar (`docker compose up -d`).
- `exploracao/` passa pelo lint, sem testes: são scripts de análise, fora da
  aplicação.
