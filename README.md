<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/marca/alvor-logo-escuro.svg">
    <img src="docs/marca/alvor-logo.svg" alt="Alvor" height="72">
  </picture>
</h1>

<p align="center">Plataforma de indicadores educacionais e demográficos dos municípios brasileiros</p>

<p align="center">
  <a href="https://github.com/pedroarthur-almeida/desafio_tactgeo/actions/workflows/ci.yml"><img src="https://github.com/pedroarthur-almeida/desafio_tactgeo/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

O **Alvor** é uma plataforma que coleta dados públicos do **INEP** e do **IBGE**, trata e relaciona
essas informações por município, armazena o resultado em **PostgreSQL** e os
disponibiliza por uma **API REST** e um **dashboard interativo**.

---

## Sumário

- [Visão geral](#visão-geral)
- [Arquitetura](#arquitetura)
- [Stack e decisões técnicas](#stack-e-decisões-técnicas)
- [Fontes de dados](#fontes-de-dados)
- [Modelagem do banco](#modelagem-do-banco)
- [ETL](#etl)
- [API](#api)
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
   onde agir (ver [Insights](docs/dados.md#insights)).

## Arquitetura

| Componente | Pasta | Situação |
|---|---|---|
| Banco de dados (PostgreSQL 18 em Docker) | `docker-compose.yml` | ✅ |
| Backend (Django + DRF) | `backend/` | ✅ |
| ETL (comandos Django) | `backend/apps/ingestao/` | ✅ |
| API REST (DRF) | `backend/apps/*/views.py` | ✅ |
| Frontend (React + TypeScript) | `frontend/` | ✅ |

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
| `indicadores` | Consultas que cruzam domínios: resumo, tabela analítica (insights) e ficha do município |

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
| Frontend | React 19, TypeScript, Vite, React Router, TanStack Query; gráficos e mapa em SVG próprio |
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

Na primeira carga apareceu um defeito numa planilha oficial do INEP: o
rendimento de 2025 publicado com o nome da coluna de 2023. O ETL corrige o
nome depois de confirmar o valor pela fórmula do IDEB. Detalhes, opções do
comando, validações e resultados em
[docs/etl.md](docs/etl.md); decisões no
[ADR 010](docs/decisoes/010-arquitetura-do-etl.md).

## API

API REST pública e **somente leitura** em `/api/v1/`, com documentação
interativa em **`/api/docs/`** (Swagger, gerada do código).

| Grupo | Exemplos de endpoints |
|---|---|
| Territórios | `/ufs/`, `/municipios/?uf=PE&busca=rec`, `/municipios/contornos/?uf=PE` (GeoJSON) |
| Educação | `/ideb/municipios/`, `/ideb/oficial/`, `/ideb/ranking/?uf=PE`, `/censo/totais/?uf=PE`, `/escolas/{codigo}/` |
| Socioeconômico | `/populacao/`, `/pib/` (com PIB per capita) |
| Indicadores | `/indicadores/resumo/?uf=PE`, `/indicadores/municipios/` (tabela analítica com o IDEB esperado pela riqueza), `/indicadores/municipios/{codigo}/` (ficha) |
| Transparência | `/ingestao/execucoes/`, `/status/` |

Filtros e paginação em todas as listagens, validação de todos os parâmetros,
formato único de erro, limite de requisições, CORS restrito ao dashboard e
cache das respostas pesadas. Detalhes, exemplos reais e medições de
desempenho em [docs/api.md](docs/api.md); decisões no
[ADR 011](docs/decisoes/011-api.md).

## Identidade visual

*Alvor* é a primeira claridade da manhã. O símbolo é um sol nascendo no
horizonte, com arcos desenhados como as curvas de nível de um mapa, já que
todos os dados são organizados por território.

A interface é neutra, em grafite e off-white, e a cor da marca (um âmbar de
"primeira luz") só aparece nos destaques. Nos gráficos, cada cor tem uma
função fixa: identificar as etapas de ensino, mostrar intensidade no mapa ou
indicar se um município está abaixo ou acima do esperado. As cores de texto
passam no contraste mínimo de leitura (WCAG AA) e as dos gráficos foram
verificadas para daltonismo. Títulos em Manrope; texto e números em Inter.

![Paleta de cores do Alvor](docs/marca/paleta.svg)

Logo em todas as versões, códigos das cores e regras de uso em
[docs/identidade-visual.md](docs/identidade-visual.md).

## Como executar

### Pré-requisitos

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (ou Docker Engine com Compose)

Banco, API, dashboard e o agendador da atualização dos dados rodam em
containers; não é preciso instalar Python nem Node.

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

### 2. Subir os serviços

```bash
docker compose up -d --wait
```

Monta a imagem do backend, sobe o PostgreSQL, aplica as migrations, cria a
tabela de cache e inicia a API, o dashboard e o agendador. Na primeira vez, o
container do dashboard instala as dependências (cerca de 1 minuto).

### 3. Carregar os dados

```bash
docker compose exec backend python manage.py ingerir --todas
```

Baixa cerca de 750 MB na primeira vez e leva alguns minutos (ver [ETL](#etl)).
Os arquivos ficam num volume do Docker e não são baixados de novo.

| Endereço | O quê |
|---|---|
| http://localhost:5173 | Dashboard |
| http://localhost:8000/api/v1/ | API |
| http://localhost:8000/api/docs/ | Documentação da API (Swagger) |

O código do backend e do frontend fica montado nos containers: ao editar um
arquivo, o servidor recarrega.

### Atualização automática dos dados

O serviço `agendador` roda `ingerir --todas --atualizar-arquivos` uma vez por
mês (padrão: dia 1, às 3h; `INGESTAO_DIA` e `INGESTAO_HORA` no `.env`). O ETL
compara o hash de cada fonte e pula as que não mudaram. Para acompanhar:

```bash
docker compose logs agendador
docker compose exec backend tail -n 50 /app/logs/ingestao.log
```

O histórico de cada execução também está em `/api/v1/ingestao/execucoes/`.
Decisão em [ADR 013](docs/decisoes/013-docker-e-atualizacao-automatica.md).

### Comandos úteis

```bash
docker compose stop                 # para os serviços, sem apagar nada
docker compose down                 # remove os containers (os volumes ficam)
docker compose logs -f backend      # acompanha a API
```

### Sem Docker para o backend

Para rodar os testes do backend ou usar o Python da máquina (3.12 ou
superior), com o banco ainda no Docker:

```bash
docker compose up -d --wait db
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate    |    Linux/macOS: source .venv/bin/activate
pip install -r requirements-dev.txt
python manage.py migrate
python manage.py createcachetable
python manage.py runserver
```

Nesse caso, `POSTGRES_HOST=localhost` no `.env`, e `DATA_DIR` pode apontar
para outra pasta dos arquivos baixados (vazio: `data/` do repositório).

### Análise exploratória

Os scripts usados para analisar as fontes antes do ETL continuam no
repositório e reproduzem os números de [docs/dados.md](docs/dados.md). Não
são necessários para executar a plataforma. Detalhes em
[exploracao/README.md](exploracao/README.md).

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

No dashboard, dentro do container:

```bash
docker compose exec frontend npm run lint        # ESLint
docker compose exec frontend npm run typecheck   # TypeScript
docker compose exec frontend npm test            # Vitest
docker compose exec frontend npm run build       # build de produção
```

O **CI** (GitHub Actions, [`.github/workflows/ci.yml`](.github/workflows/ci.yml))
roda a cada push na `main` e a cada Pull Request, com dois jobs: no backend,
lint, verificação das migrations, esquema OpenAPI, checagem de segurança de
produção e testes com cobertura; no frontend, lint, tipos, testes e build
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
│   │   ├── ingestao/        # ETL
│   │   └── indicadores/     # Consultas que cruzam domínios (sem tabelas)
│   ├── certs/               # Certificado intermediário do INEP (ver README da pasta)
│   ├── config/
│   │   ├── settings/        # Configurações por ambiente
│   │   └── urls.py
│   ├── Dockerfile           # Imagem da API e do agendador
│   ├── manage.py
│   ├── conftest.py          # Dados de apoio compartilhados pelos testes
│   ├── pyproject.toml       # Configuração do pytest e da cobertura
│   ├── requirements.txt     # Dependências da aplicação
│   └── requirements-dev.txt # + testes e qualidade
├── docker-compose.yml       # Banco, API, dashboard e agendador
├── data/                    # Pasta de dados padrão fora do Docker (DATA_DIR)
│   ├── raw/                 # Arquivos baixados das fontes (não versionados)
│   └── processed/           # Arquivos intermediários (não versionados)
├── docs/
│   ├── decisoes/            # Registro das decisões técnicas (ADRs)
│   ├── dados.md             # Fontes, qualidade dos dados, tratamentos e conclusões
│   ├── diario.md            # Diário de desenvolvimento, etapa por etapa
│   ├── api.md               # Endpoints, exemplos, erros e desempenho da API
│   ├── etl.md               # Processo de ingestão, validações e resultados
│   ├── identidade-visual.md # Nome, logo, cores e fontes da plataforma
│   ├── imagens/             # Capturas de tela usadas na documentação
│   ├── marca/               # Arquivos do logo (SVG) e imagem da paleta
│   ├── modelagem.md         # Diagrama e explicação do banco de dados
│   └── planejamento.md      # Etapas e checklist do enunciado
├── exploracao/              # Scripts de análise exploratória das fontes
├── frontend/                # Dashboard (React + TypeScript + Vite)
│   ├── public/              # Logo e favicon
│   └── src/
│       ├── api/             # Cliente da API, tipos e consultas
│       ├── componentes/     # Barra lateral, mapa, painel do município, gráficos
│       ├── paginas/         # abas do dashboard e ficha do município
│       ├── estilos/         # Identidade visual em variáveis CSS
│       └── testes/
├── .env.example             # Modelo das variáveis de ambiente
├── docker-compose.yml
└── ruff.toml                # Configuração do linter
```

## Documentação

- [Planejamento e checklist do enunciado](docs/planejamento.md)
- [Dados: fontes, qualidade, conclusões e insights](docs/dados.md)
- [Modelagem do banco (diagrama)](docs/modelagem.md)
- [ETL: processo, validações e resultados](docs/etl.md)
- [API: endpoints, exemplos, erros e desempenho](docs/api.md)
- [Identidade visual: nome, logo, cores e fontes](docs/identidade-visual.md)
- [Diário de desenvolvimento](docs/diario.md)
- [Decisões técnicas (ADRs)](docs/decisoes/README.md)
