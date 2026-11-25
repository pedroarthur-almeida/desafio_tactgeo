# Plataforma de Indicadores Educacionais e Demográficos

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
- [Como executar](#como-executar)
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
2. **API REST:** consulta, filtros, detalhes e indicadores agregados.
3. **Dashboard:** indicadores, gráficos, mapa e filtros por recorte.

## Arquitetura

_Será detalhada ao longo do desenvolvimento._

| Componente | Pasta | Situação |
|---|---|---|
| Banco de dados (PostgreSQL 18 em Docker) | `docker-compose.yml` | ✅ |
| Backend (Django + DRF) | `backend/` | 🟨 projeto configurado |
| ETL (comandos Django) | `backend/` | ⬜ |
| Frontend (React + TypeScript) | `frontend/` | ⬜ |

## Stack e decisões técnicas

| Camada | Tecnologia |
|---|---|
| Banco de dados | PostgreSQL 18 (Docker) |
| Backend / API | Python, Django 6.1, Django REST Framework |
| ETL | Comandos de gerenciamento do Django + pandas |
| Frontend | React, TypeScript, Vite |

Cada escolha está justificada em [docs/decisoes/](docs/decisoes/README.md).

## Fontes de dados

| Fonte | Acesso | Conteúdo |
|---|---|---|
| IBGE – Localidades | API REST | Regiões, UFs e municípios |
| IBGE – SIDRA | API REST | População e PIB municipal |
| IBGE – Malhas | API REST (GeoJSON) | Contorno dos municípios |
| INEP – IDEB | Arquivo .xlsx | IDEB, SAEB e taxa de aprovação por município |
| INEP – Censo Escolar | Arquivo .csv | Escolas, matrículas e infraestrutura |

Detalhes em [docs/planejamento.md](docs/planejamento.md#fontes-de-dados).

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
pip install -r requirements.txt
python manage.py migrate
```

### 4. Executar

```bash
python manage.py runserver
```

_As instruções do ETL, da API e do frontend serão adicionadas nas próximas etapas._

## Estrutura do repositório

```
.
├── backend/                 # Projeto Django (API e ETL)
│   ├── config/              # Configurações do projeto
│   ├── manage.py
│   └── requirements.txt
├── data/
│   ├── raw/                 # Arquivos baixados das fontes (não versionados)
│   └── processed/           # Arquivos intermediários (não versionados)
├── docs/
│   ├── decisoes/            # Registro das decisões técnicas (ADRs)
│   ├── diario.md            # Diário de desenvolvimento, etapa por etapa
│   └── planejamento.md      # Etapas e checklist do enunciado
├── .env.example             # Modelo das variáveis de ambiente
└── docker-compose.yml
```

## Documentação

- [Planejamento e checklist do enunciado](docs/planejamento.md)
- [Diário de desenvolvimento](docs/diario.md)
- [Decisões técnicas (ADRs)](docs/decisoes/README.md)
