# ADR 008 – Testes, qualidade de código e integração contínua

**Status:** aceita · **Etapa:** 3

## Contexto

O enunciado lista testes automatizados como diferencial e avalia a qualidade e
a legibilidade do código, a qualidade da ingestão e a consistência da API.
Testes deixados para o final costumam não ser escritos, e um repositório sem
verificação automática depende de alguém lembrar de rodar tudo antes de cada
commit.

## Decisão

- **Testes escritos junto com cada parte**, e não em uma etapa própria:
  - etapa 3: restrições do banco (duplicatas e valores inválidos rejeitados) e
    configurações de segurança;
  - etapa 4: transformações do ETL e reexecução sem duplicar;
  - etapa 5: endpoints, filtros, validação e erros;
  - etapa 6: componentes principais do dashboard.
- **Ferramentas:** `pytest` + `pytest-django`, rodando no **PostgreSQL** (o
  mesmo banco da aplicação), e `pytest-cov` para medir a cobertura.
- **Qualidade:** **Ruff** como linter e formatador do Python, com regras de
  estilo, erros comuns, ordem de imports, boas práticas de Django e
  segurança (`S`, derivado do Bandit). No frontend, ESLint (etapa 6).
- **Integração contínua (GitHub Actions)** a cada push na `main` e a cada Pull
  Request, com:
  1. lint e verificação de formatação;
  2. verificação de que as migrations estão em dia com os models;
  3. `check --deploy` com as configurações de produção, falhando em qualquer
     alerta;
  4. testes com cobertura, contra um PostgreSQL 18 de verdade;
  5. esquema OpenAPI da API válido e sem avisos (desde a etapa 5).
- **Dependências separadas:** `requirements.txt` (aplicação) e
  `requirements-dev.txt` (testes e qualidade).
- **Nenhum segredo no arquivo do CI:** a `DJANGO_SECRET_KEY` é gerada
  aleatoriamente a cada execução. As credenciais do banco no arquivo são só do
  PostgreSQL temporário criado para o CI e descartado ao final.

## Alternativas consideradas

- **Testes do Django (`manage.py test`, unittest):** funcionam, mas o pytest
  tem *fixtures* mais simples, saída mais clara e plugins de cobertura.
- **SQLite nos testes:** mais rápido, mas diferente do banco real; foi
  descartado desde o [ADR 002](002-postgresql-com-docker.md).
- **flake8 + black + isort:** três ferramentas para o que o Ruff faz sozinho,
  e mais lento.
- **Meta de 100% de cobertura:** estimula testes sem valor; o foco é nas
  partes críticas (transformações, integridade, respostas da API).
- **Entrega contínua (deploy automático):** fora do escopo; não há servidor de
  destino e o enunciado não pede publicação.

## Consequências

- Cada Pull Request mostra se os testes, o lint e a checagem de segurança
  passaram antes do merge.
- Rodar localmente exige o banco no ar (`docker compose up -d`), pois os
  testes usam o PostgreSQL.
- Os scripts de exploração (`exploracao/`) passam pelo lint, mas não têm
  testes: servem para investigar os dados, não são código de produção.
