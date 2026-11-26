# Plataforma de Indicadores Educacionais e Demográficos

[![CI](https://github.com/pedroarthur-almeida/desafio_tactgeo/actions/workflows/ci.yml/badge.svg)](https://github.com/pedroarthur-almeida/desafio_tactgeo/actions/workflows/ci.yml)

Plataforma que coleta dados públicos do **INEP** e do **IBGE**, trata e relaciona
essas informações por município, armazena o resultado em **PostgreSQL** e os
disponibiliza por uma **API REST** e um **dashboard interativo**.

> 🚧 **Em desenvolvimento.** Este README é atualizado a cada etapa. O andamento
> está no [diário de desenvolvimento](docs/diario.md) e o que falta está na
> [checklist do planejamento](docs/planejamento.md#checklist-do-enunciado).

---

## Sumário

- [Visão geral](#visão-geral)
- [Arquitetura](#arquitetura)
- [Stack e decisões técnicas](#stack-e-decisões-técnicas)
- [Fontes de dados](#fontes-de-dados)
- [Modelagem do banco](#modelagem-do-banco)
- [ETL](#etl)
- [Identidade visual](#identidade-visual)
- [Como executar](#como-executar)
- [Testes e qualidade](#testes-e-qualidade)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Documentação](#documentação)

---

## Visão geral

O fluxo da aplicação:

```
INEP (arquivos) ─┐
                 ├─► ETL ─► PostgreSQL ─► API REST (Django) ─► Dashboard (React)
IBGE (APIs)    ──┘
```

1. **ETL:** baixa os dados das fontes, trata inconsistências, duplicidades e
   valores ausentes, padroniza e relaciona as fontes pelo código IBGE do
   município e grava no banco. Pode ser executado várias vezes sem duplicar
   dados.
2. **API REST:** consulta, filtros, detalhes e indicadores agregados, somente
   leitura.
3. **Dashboard:** indicadores, gráficos, mapa, filtros e insights que apontam
   onde agir (ver [Insights](docs/dados.md#insights-que-vão-além-de-mostrar-números)).

## Arquitetura

| Componente | Pasta | Situação |
|---|---|---|
| Banco de dados (PostgreSQL 18 em Docker) | `docker-compose.yml` | ✅ |
| Backend (Django + DRF) | `backend/` | 🟨 arquitetura, segurança, testes e models prontos |
| ETL (comandos Django) | `backend/apps/ingestao/` | ✅ |
| API REST | `backend/apps/*/views.py` | ⬜ |
| Frontend (React + TypeScript) | `frontend/` | ⬜ |

### Backend

O backend é organizado em **um app por domínio** e em **camadas** com papéis
fixos ([ADR 006](docs/decisoes/006-arquitetura-do-backend.md)):

| App | Responsabilidade |
|---|---|
| `core` | Código compartilhado: usuário, modelo base, utilidades da API |
| `territorios` | Regiões, UFs e municípios (referência do IBGE) |
| `educacao` | IDEB e Censo Escolar (INEP) |
| `socioeconomico` | População e PIB (IBGE) |
| `ingestao` | ETL: leitura, tratamento, carga e registro das execuções |

As configurações são separadas por ambiente em `backend/config/settings/`
(`development`, `test`, `production`). Em produção, a aplicação exige HTTPS,
usa cookies seguros, HSTS e Content Security Policy, e passa no
`manage.py check --deploy` sem alertas ([ADR 007](docs/decisoes/007-seguranca.md)).

## Stack e decisões técnicas

| Camada | Tecnologia |
|---|---|
| Banco de dados | PostgreSQL 18 (Docker) |
| Backend / API | Python, Django 6.1, Django REST Framework |
| ETL | Comandos de gerenciamento do Django + pandas |
| Frontend | React, TypeScript, Vite |
| Testes e qualidade | pytest, pytest-django, pytest-cov, Ruff, GitHub Actions |

Cada escolha está justificada em [docs/decisoes/](docs/decisoes/README.md).

## Fontes de dados

| Fonte | Acesso | Conteúdo | Período |
|---|---|---|---|
| IBGE – Localidades | API REST | Regiões, UFs e municípios | atual |
| IBGE – SIDRA | API REST | População e PIB municipal | 2001–2026 |
| IBGE – Malhas | API REST (GeoJSON) | Contorno dos municípios | atual |
| INEP – IDEB | Arquivo .xlsx | IDEB, SAEB, taxa de aprovação e metas por município, UF e Brasil | 2005–2025 |
| INEP – Censo Escolar (microdados) | Arquivo .csv | Escolas, matrículas, turmas, docentes e infraestrutura | 2021–2025 |

A análise de cada fonte, os problemas de qualidade encontrados, o tratamento
de cada um e as principais conclusões estão em [docs/dados.md](docs/dados.md).

Alguns achados da análise:

- o IDEB dos anos iniciais (rede pública, mediana dos municípios) subiu de 3,6
  em 2005 para 6,2 em 2025, com queda em 2021 (pandemia);
- a qualidade cai ao longo da trajetória escolar: 6,2 (anos iniciais) → 5,1
  (anos finais) → 4,5 (ensino médio);
- só 42,5% das escolas públicas têm internet para os alunos (eram 31,5% em 2021).

## Modelagem do banco

O município (código IBGE) é o centro do modelo: territórios, IDEB, Censo
Escolar, população e PIB se ligam a ele. As regras de integridade (unicidade,
escalas válidas, categorias válidas) ficam no próprio PostgreSQL e cada uma
tem um teste automatizado.

O **diagrama** e a explicação de cada tabela estão em
[docs/modelagem.md](docs/modelagem.md); as decisões, no
[ADR 009](docs/decisoes/009-modelagem-do-banco.md).

## ETL

Um comando carrega todas as fontes, na ordem certa:

```bash
cd backend
python manage.py ingerir --todas
```

Cada fonte passa por extração (com novas tentativas), transformação
(limpeza, padronização e validação), checagem de qualidade e carga numa
transação. O processo é **idempotente**: rodar de novo não duplica dados, e
uma fonte que não mudou é pulada. Cada execução fica registrada (tabela
`ExecucaoIngestao`, visível no admin, e `logs/ingestao.log`), e as linhas
descartadas são salvas com o motivo.

Resultado da primeira carga: cerca de **1,85 milhão de linhas**. As
matrículas carregadas batem **exatamente** com os números oficiais do INEP
de 2021 a 2025.

Durante a carga, o ETL encontrou e corrigiu, de forma verificada, um defeito
numa planilha oficial do INEP (o rendimento de 2025 publicado com o nome de
2023). Detalhes, opções do comando, validações e resultados em
[docs/etl.md](docs/etl.md); decisões no
[ADR 010](docs/decisoes/010-arquitetura-do-etl.md).

## Identidade visual

_Definida na etapa 6._ Nome da plataforma, logo, paleta de cores (validada
para contraste e daltonismo), tipografia e padrões de gráficos serão
documentados em `docs/identidade-visual.md` e resumidos aqui.

## Como executar

### Pré-requisitos

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (ou Docker Engine com Compose)
- Python 3.12 ou superior

### 1. Configurar as variáveis de ambiente

```bash
cp .env.example .env
```

No PowerShell: `Copy-Item .env.example .env`.

Edite o `.env` e defina ao menos `DJANGO_SECRET_KEY` e `POSTGRES_PASSWORD`.
Opcionalmente, `DATA_DIR` define onde ficam os arquivos baixados das fontes
(cerca de 750 MB); vazio, usa a pasta `data/` do repositório.
Para gerar uma chave:

```bash
python -c "import secrets; print(secrets.token_urlsafe(50))"
```

### 2. Subir o banco de dados

```bash
docker compose up -d --wait
```

### 3. Preparar o backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate    |    Linux/macOS: source .venv/bin/activate
pip install -r requirements-dev.txt   # aplicação + testes e qualidade
python manage.py migrate
```

Para instalar só o necessário para rodar a aplicação, use `requirements.txt`.

### 4. Carregar os dados

```bash
python manage.py ingerir --todas
```

Baixa cerca de 750 MB na primeira vez (ver [ETL](#etl)).

### 5. Executar

```bash
python manage.py runserver
```

O `manage.py` usa as configurações de desenvolvimento. Para outro ambiente,
defina `DJANGO_SETTINGS_MODULE` (ex.: `config.settings.production`).

_As instruções da API e do frontend serão adicionadas nas próximas etapas._

### Exploração dos dados (opcional)

Scripts usados para analisar as fontes antes da construção do ETL (cerca de
750 MB de download). Detalhes em [exploracao/README.md](exploracao/README.md).

```bash
python exploracao/baixar_fontes.py
python exploracao/analisar_fontes.py
```

## Testes e qualidade

Os testes rodam no PostgreSQL (o banco precisa estar no ar). A partir de `backend/`:

```bash
pytest                 # testes
pytest --cov           # testes com relatório de cobertura
pytest --create-db     # recria o banco de testes (após mudar migrations)
```

Lint e formatação, a partir da raiz:

```bash
ruff check .
ruff format .
```

O **CI** (GitHub Actions, [`.github/workflows/ci.yml`](.github/workflows/ci.yml))
roda a cada push na `main` e a cada Pull Request: lint, verificação das
migrations, checagem de segurança de produção e testes com cobertura
([ADR 008](docs/decisoes/008-testes-qualidade-e-ci.md)).

## Estrutura do repositório

```
.
├── .github/workflows/       # Integração contínua (GitHub Actions)
├── backend/                 # Projeto Django (API e ETL)
│   ├── apps/
│   │   ├── core/            # Código compartilhado
│   │   ├── territorios/     # Regiões, UFs e municípios
│   │   ├── educacao/        # IDEB e Censo Escolar
│   │   ├── socioeconomico/  # População e PIB
│   │   └── ingestao/        # ETL
│   ├── certs/               # Certificado intermediário do INEP (ver README da pasta)
│   ├── config/
│   │   ├── settings/        # Configurações por ambiente
│   │   └── urls.py
│   ├── manage.py
│   ├── conftest.py          # Dados de apoio compartilhados pelos testes
│   ├── pyproject.toml       # Configuração do pytest e da cobertura
│   ├── requirements.txt     # Dependências da aplicação
│   └── requirements-dev.txt # + testes e qualidade
├── data/                    # Pasta de dados padrão (configurável por DATA_DIR)
│   ├── raw/                 # Arquivos baixados das fontes (não versionados)
│   └── processed/           # Arquivos intermediários (não versionados)
├── docs/
│   ├── decisoes/            # Registro das decisões técnicas (ADRs)
│   ├── dados.md             # Fontes, qualidade dos dados, tratamentos e conclusões
│   ├── diario.md            # Diário de desenvolvimento, etapa por etapa
│   ├── etl.md               # Processo de ingestão, validações e resultados
│   ├── imagens/             # Capturas de tela usadas na documentação
│   ├── modelagem.md         # Diagrama e explicação do banco de dados
│   └── planejamento.md      # Etapas e checklist do enunciado
├── exploracao/              # Scripts de análise exploratória das fontes
├── .env.example             # Modelo das variáveis de ambiente
├── docker-compose.yml
└── ruff.toml                # Configuração do linter
```

## Documentação

- [Planejamento e checklist do enunciado](docs/planejamento.md)
- [Dados: fontes, qualidade, conclusões e insights](docs/dados.md)
- [Modelagem do banco (diagrama)](docs/modelagem.md)
- [ETL: processo, validações e resultados](docs/etl.md)
- [Diário de desenvolvimento](docs/diario.md)
- [Decisões técnicas (ADRs)](docs/decisoes/README.md)
