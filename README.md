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

O Alvor coleta dados públicos do INEP (IDEB e Censo Escolar) e do
IBGE (municípios, população e PIB), trata e relaciona as fontes por
município, guarda o resultado em PostgreSQL e o disponibiliza por uma
API REST e um dashboard interativo.

![Visão geral de Pernambuco: manchete, posição entre as UFs, mapa do IDEB por município e a evolução comparada ao Brasil](docs/imagens/dashboard-visao-geral.png)

## Início rápido

Com o [Docker](https://www.docker.com/products/docker-desktop/) instalado e
aberto:

```bash
cp .env.example .env        # defina DJANGO_SECRET_KEY e POSTGRES_PASSWORD
docker compose up -d --wait
```

Ao subir, os dados são carregados sozinhos. Na primeira vez, a carga baixa
cerca de 750 MB e grava mais de 1,8 milhão de linhas: leva de 5 a 15 minutos,
conforme o computador e a internet. O dashboard, em http://localhost:5173,
já abre mostrando o progresso de cada fonte e passa para as análises quando a
carga termina. API em http://localhost:8000/api/v1/ e documentação da API em
http://localhost:8000/api/docs/. Detalhes em
[Como executar](#como-executar); se algo der errado, veja
[Problemas comuns](#problemas-comuns).

---

## Sumário

- [Visão geral](#visão-geral)
- [O dashboard](#o-dashboard)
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

```
INEP (arquivos) ─┐
                 ├─► ETL ─► PostgreSQL ─► API REST (Django) ─► Dashboard (React)
IBGE (APIs)    ──┘
```

1. **ETL:** baixa as fontes, trata inconsistências, duplicidades e valores
   ausentes, relaciona tudo pelo código IBGE do município e grava no banco.
   Pode ser executado várias vezes sem duplicar dados, e roda sozinho uma vez
   por mês.
2. **API REST:** consulta, filtros, detalhes e indicadores agregados, somente
   leitura.
3. **Dashboard:** indicadores, gráficos, mapa e filtros, com análises que
   apontam onde agir. Como cada indicador é calculado está em
   [docs/dados.md](docs/dados.md#insights).

## O dashboard

Filtros por UF (ou Brasil), etapa, rede e edição do IDEB, guardados no
endereço; a lista de cada filtro explica as opções. Cada aba responde a uma
pergunta, e os textos são gerados a partir dos dados do recorte escolhido. A
página "Como ler o painel" explica o IDEB, os filtros e as abas.

| Aba | Pergunta |
|---|---|
| Visão geral | Como o IDEB do recorte está entre as UFs e em relação ao Brasil? Mapa dos municípios, evolução desde 2005 e as 27 UFs lado a lado |
| Aprendizagem | O que separa os municípios: a nota ou a aprovação? Quão longe estão os melhores dos piores? |
| Condições | Que contexto cerca as escolas: internet para os alunos, riqueza do município e matrículas? |
| Onde agir | Que municípios acumulam mais alertas ao mesmo tempo? |
| Explorar | Como cada município está em todos os indicadores? Tabela com busca, filtros, ordenação e CSV |
| Ficha do município | Como um município evoluiu, com quem ele pode aprender e que alertas tem? |

<table>
  <tr>
    <td width="50%"><img src="docs/imagens/dashboard-aprendizagem.png" alt="Aprendizagem: nota no SAEB e aprovação por município"></td>
    <td width="50%"><img src="docs/imagens/dashboard-onde-agir.png" alt="Onde agir: alertas por município"></td>
  </tr>
  <tr>
    <td><sub><b>Aprendizagem:</b> em PE, 35 municípios aprovam quase todos os alunos com nota entre as 25% mais baixas do país.</sub></td>
    <td><sub><b>Onde agir:</b> em PE, 19 municípios acumulam três alertas ou mais; cada alerta tem critério fixo e explica por que importa.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/imagens/dashboard-condicoes.png" alt="Condições: municípios com mais alunos em escolas sem internet"></td>
    <td><img src="docs/imagens/dashboard-ficha.png" alt="Ficha de Manari: evolução do IDEB, municípios parecidos e alertas"></td>
  </tr>
  <tr>
    <td><sub><b>Condições:</b> 24 dos 185 municípios de PE reúnem metade dos alunos em escolas sem internet.</sub></td>
    <td><sub><b>Ficha do município:</b> evolução das três etapas, com quem aprender e alertas.</sub></td>
  </tr>
</table>

Também há tema escuro e layout para celular.

## Arquitetura

| Componente | Pasta | O que faz |
|---|---|---|
| Banco de dados | `docker-compose.yml` (serviço `db`) | PostgreSQL 18 com as restrições de integridade |
| Backend | `backend/` | Django + DRF: modelos, API e ETL |
| ETL | `backend/apps/ingestao/` | Comando `ingerir`, um pipeline por fonte |
| Agendador | `docker-compose.yml` (serviço `agendador`) | Faz a primeira carga ao subir e atualiza os dados uma vez por mês |
| Frontend | `frontend/` | React + TypeScript; gráficos em SVG e mapa em canvas, servido pelo nginx |

O backend tem um app por domínio e camadas com papéis fixos
([ADR 006](docs/decisoes/006-arquitetura-do-backend.md)):

| App | Responsabilidade |
|---|---|
| `core` | Código compartilhado: usuário, modelo base, utilidades da API |
| `territorios` | Regiões, UFs e municípios (referência do IBGE) |
| `educacao` | IDEB e Censo Escolar (INEP) |
| `socioeconomico` | População e PIB (IBGE) |
| `ingestao` | ETL: leitura, tratamento, carga e registro das execuções |
| `indicadores` | Consultas que cruzam domínios: resumo, tabela analítica, desigualdade, matrículas e ficha do município |

As configurações são separadas por ambiente em `backend/config/settings/`
(`development`, `test`, `production`). Em produção, a aplicação exige HTTPS,
usa cookies seguros, HSTS e Content Security Policy, e passa no
`manage.py check --deploy` sem alertas ([ADR 007](docs/decisoes/007-seguranca.md)).

## Stack e decisões técnicas

| Camada | Tecnologia |
|---|---|
| Banco de dados | PostgreSQL 18 |
| Backend e API | Python 3.14, Django 6.1, Django REST Framework, drf-spectacular |
| ETL | Comandos do Django + pandas |
| Frontend | React 19, TypeScript, Vite, React Router, TanStack Query |
| Execução | Docker Compose (banco, API, dashboard com nginx e agendador) |
| Testes e qualidade | pytest, Vitest, Testing Library, Ruff, ESLint, GitHub Actions |

Cada escolha está justificada nos [ADRs](docs/decisoes/README.md).

## Fontes de dados

| Fonte | Acesso | Conteúdo | Período |
|---|---|---|---|
| IBGE, Localidades | API REST | Regiões, UFs e municípios | atual |
| IBGE, SIDRA | API REST | População e PIB municipal | 2001 a 2026 |
| IBGE, Malhas | API REST (GeoJSON) | Contorno dos municípios | atual |
| INEP, IDEB | Arquivo .xlsx | IDEB, SAEB, aprovação e metas por município, UF e Brasil | 2005 a 2025 |
| INEP, Censo Escolar (microdados) | Arquivo .csv | Escolas, matrículas, docentes e infraestrutura | 2021 a 2025 |

A análise de cada fonte, os problemas encontrados, o tratamento de cada um e
os cuidados de interpretação estão em [docs/dados.md](docs/dados.md).

## Modelagem do banco

O município (código IBGE) é o centro do modelo: territórios, IDEB, Censo
Escolar, população e PIB se ligam a ele. As regras de integridade (unicidade,
escalas e categorias válidas) ficam no próprio PostgreSQL, e cada uma tem um
teste.

```mermaid
erDiagram
    REGIAO ||--|{ UF : "tem"
    UF ||--|{ MUNICIPIO : "tem"
    MUNICIPIO ||--o| CONTORNO_MUNICIPIO : "contorno"
    MUNICIPIO ||--o{ IDEB_MUNICIPAL : "IDEB por edição, etapa e rede"
    REGIAO ||--o{ IDEB_OFICIAL : "IDEB oficial"
    UF ||--o{ IDEB_OFICIAL : "IDEB oficial"
    MUNICIPIO ||--o{ ESCOLA : "tem"
    ESCOLA ||--o{ CENSO_ESCOLA : "dados por ano"
    MUNICIPIO ||--o{ RESUMO_CENSO_MUNICIPIO : "totais por ano e rede"
    MUNICIPIO ||--o{ POPULACAO_MUNICIPIO : "população por ano"
    MUNICIPIO ||--o{ PIB_MUNICIPIO : "PIB por ano"
```

Visão geral das tabelas de dados; a tabela `EXECUCAO_INGESTAO` registra cada
carga do ETL e não se liga às demais. O diagrama completo, com colunas, chaves
e restrições, e a explicação de cada tabela estão em
[docs/modelagem.md](docs/modelagem.md); as decisões, no
[ADR 009](docs/decisoes/009-modelagem-do-banco.md).

## ETL

```bash
docker compose exec backend python manage.py ingerir --todas
```

No Docker, o agendador roda essa carga sozinho ao subir, quando falta alguma
fonte; o comando serve para rodar à mão. Uma trava no PostgreSQL impede duas
cargas ao mesmo tempo.

Cada fonte passa por extração (com novas tentativas), transformação
(limpeza, padronização e validação), checagem de qualidade e carga numa
transação. O processo é idempotente: rodar de novo não duplica dados, e
uma fonte cujo hash não mudou é pulada. Cada execução fica registrada (tabela
`ExecucaoIngestao` e `ingestao.log`), e as linhas descartadas são salvas com o
motivo.

A carga completa grava cerca de 1,85 milhão de linhas, e as matrículas
batem com os números oficiais do INEP de 2021 a 2025. É reproduzível: num
clone limpo, todas as tabelas terminam com as mesmas contagens.

Duas planilhas oficiais do INEP vieram com defeito (uma coluna com o nome
errado e um código de coluna vazio); o ETL corrige e registra as duas.
Detalhes em [docs/etl.md](docs/etl.md); decisões nos ADRs
[010](docs/decisoes/010-arquitetura-do-etl.md) e
[013](docs/decisoes/013-docker-e-atualizacao-automatica.md).

## API

API REST somente leitura em `/api/v1/`, com documentação interativa em
`/api/docs/` (Swagger, gerada do código).

| Grupo | Exemplos de endpoints |
|---|---|
| Territórios | `/ufs/`, `/municipios/?uf=PE&busca=rec`, `/municipios/contornos/?uf=PE` (GeoJSON) |
| Educação | `/ideb/municipios/`, `/ideb/oficial/`, `/ideb/ranking/?uf=PE`, `/censo/totais/?uf=PE`, `/escolas/{codigo}/` |
| Socioeconômico | `/populacao/`, `/pib/` (com PIB per capita) |
| Indicadores | `/indicadores/resumo/`, `/indicadores/municipios/` (tabela analítica), `/indicadores/municipios/{codigo}/` (ficha), `/indicadores/desigualdade/`, `/indicadores/trajetoria/`, `/indicadores/matriculas/`, `/indicadores/cobertura/` |
| Transparência | `/ingestao/execucoes/`, `/status/` |

Filtros e paginação nas listagens, validação de todos os parâmetros, formato
único de erro, limite de requisições, CORS restrito ao dashboard e cache das
consultas pesadas. Exemplos reais e medições de desempenho em
[docs/api.md](docs/api.md); decisões no [ADR 011](docs/decisoes/011-api.md).

## Identidade visual

*Alvor* é a primeira claridade da manhã. O símbolo é um sol nascendo no
horizonte, com arcos desenhados como as curvas de nível de um mapa, já que
todos os dados são organizados por território.

A interface é neutra, e a cor da marca (um âmbar de "primeira luz") só aparece
nos destaques. Nos gráficos, cada cor tem uma função fixa. As cores de texto
passam no contraste mínimo de leitura (WCAG AA), e as dos gráficos foram
verificadas para daltonismo. Títulos em Manrope; texto e números em Inter.

![Paleta de cores do Alvor](docs/marca/paleta.svg)

Logo, cores e regras de uso em [docs/identidade-visual.md](docs/identidade-visual.md).

## Como executar

### Pré-requisitos

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (ou
  Docker Engine com o Compose v2), aberto antes dos comandos;
- cerca de 4 GB livres em disco (banco, arquivos baixados e imagens);
- as portas 5432, 8000 e 5173 livres;
- internet para a primeira carga.

Banco, API, dashboard e agendador rodam em containers; não é preciso instalar
Python nem Node.

### 1. Configurar as variáveis de ambiente

```bash
cp .env.example .env
```

No PowerShell: `Copy-Item .env.example .env`. Defina ao menos
`DJANGO_SECRET_KEY` e `POSTGRES_PASSWORD`. Para gerar uma chave:

```bash
python -c "import secrets; print(secrets.token_urlsafe(50))"
```

### 2. Subir os serviços

```bash
docker compose up -d --wait
```

Monta as imagens do backend e do dashboard, sobe o PostgreSQL, aplica as
migrations, cria a tabela de cache e inicia a API, o dashboard (build de
produção, servido pelo nginx) e o agendador. Na primeira vez, montar as
imagens leva alguns minutos; depois, uns 30 segundos.

### 3. Carga dos dados

Começa sozinha assim que os serviços sobem: o agendador vê que o banco está
vazio e carrega as fontes. Na primeira vez, leva de 5 a 15 minutos, conforme
o computador e a internet; num clone limpo, cerca de 8 minutos. A maior
parte é o Censo Escolar: cerca de 700 MB de download e 1,2 milhão de linhas
gravadas no banco com o `COPY` do PostgreSQL. Se uma carga anterior foi interrompida,
os arquivos já baixados são reaproveitados. O dashboard mostra o progresso
de cada fonte no lugar das abas e abre sozinho quando os dados estão
completos. Para acompanhar pelo terminal:

```bash
docker compose logs -f agendador
```

Os arquivos ficam num volume do Docker e não são baixados de novo. Reiniciar
os containers não repete a carga. Para carregar só com o comando, ponha
`CARGA_AUTOMATICA=0` no `.env` e rode:

```bash
docker compose exec backend python manage.py ingerir --todas
```

| Endereço | O quê |
|---|---|
| http://localhost:5173 | Dashboard |
| http://localhost:8000/api/v1/ | API |
| http://localhost:8000/api/docs/ | Documentação da API (Swagger) |

O código do backend fica montado no container: ao editar um arquivo, a API
recarrega. Para editar o dashboard com recarga, suba o modo de
desenvolvimento, em http://localhost:5174:

```bash
docker compose --profile dev up -d frontend-dev
```

Depois de editar, `docker compose up -d --build frontend` atualiza o build
servido na porta 5173.

### Atualização automática dos dados

Além da carga inicial, o serviço `agendador` roda
`ingerir --todas --atualizar-arquivos` uma vez por mês (padrão: dia 1, às 3h;
`INGESTAO_DIA` e `INGESTAO_HORA` no `.env`). Fontes que não mudaram são
puladas, e o dashboard segue no ar com os dados anteriores até os novos
entrarem. Para acompanhar:

```bash
docker compose logs agendador
docker compose exec backend tail -n 50 /app/logs/ingestao.log
```

O histórico de cada execução também está em `/api/v1/ingestao/execucoes/`.

### Comandos úteis

```bash
docker compose stop                 # para os serviços, sem apagar nada
docker compose down                 # remove os containers (banco e arquivos ficam)
docker compose logs -f backend      # acompanha a API
```

### Problemas comuns

| Sintoma | Causa e solução |
|---|---|
| `failed to connect to the docker API` ou `Cannot connect to the Docker daemon` | O Docker não está aberto. Abra o Docker Desktop, espere ele iniciar e rode o comando de novo |
| `env file ... .env not found` | Falta o `.env`. Rode `cp .env.example .env` (no PowerShell, `Copy-Item .env.example .env`) na raiz do projeto |
| `port is already allocated` ou `address already in use` na porta 5432 | Já há um PostgreSQL na máquina. Troque `POSTGRES_PORT` no `.env` (por exemplo, `5433`) e suba de novo |
| O mesmo erro nas portas 8000 ou 5173 | Outro programa usa a porta. Feche-o e suba de novo |
| `unknown flag: --wait` | Compose antigo. Atualize o Docker ou rode `docker compose up -d` e espere cerca de um minuto |
| O dashboard mostra "Os dados estão sendo carregados" | É a primeira carga, que leva de 5 a 15 minutos, conforme o computador e a internet; o Censo Escolar é a fonte mais demorada. O painel abre sozinho no fim; o andamento está em `docker compose logs -f agendador` |
| O dashboard mostra "A carga dos dados não terminou" por mais de um minuto | A carga parou (falha de rede ou do INEP, ou container derrubado no meio). Rode `docker compose exec backend python manage.py ingerir --todas`: as fontes já carregadas são puladas, e os arquivos já baixados, reaproveitados |
| `Já há uma carga dos dados em andamento` | O agendador já está carregando. Espere terminar; o andamento está em `docker compose logs -f agendador` |
| Na primeira vez, o `up --wait` demora alguns minutos | O Docker monta as imagens do backend e do dashboard; nas seguintes, leva uns 30 segundos |

Para começar do zero, apagando banco e arquivos baixados:
`docker compose down -v`.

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

Nesse caso, use `POSTGRES_HOST=localhost` no `.env`; `DATA_DIR` define a pasta
dos arquivos baixados (vazio: `data/` do repositório).

### Análise exploratória

Os scripts usados para analisar as fontes antes do ETL reproduzem os números
de [docs/dados.md](docs/dados.md) e não são necessários para executar a
plataforma ([exploracao/README.md](exploracao/README.md)).

## Testes e qualidade

Backend (no PostgreSQL, com o banco no ar), a partir de `backend/`:

```bash
pytest                 # testes
pytest --cov           # com relatório de cobertura
```

Lint e formatação do backend, a partir da raiz: `ruff check .` e `ruff format .`.

Dashboard, no container de desenvolvimento:

```bash
docker compose --profile dev run --rm frontend-dev sh -c "npm ci && npm run lint"   # ESLint
docker compose --profile dev run --rm frontend-dev npm run typecheck              # TypeScript
docker compose --profile dev run --rm frontend-dev npm test                       # Vitest
docker compose --profile dev run --rm frontend-dev npm run build                  # build de produção
```

O primeiro comando instala as dependências num volume; os seguintes as
reaproveitam.

O CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) roda a cada
push na `main` e a cada pull request, com três jobs:

- **Backend:** lint, migrations em dia, esquema OpenAPI, checagem de segurança
  de produção e testes com cobertura;
- **Frontend:** lint, tipos, testes e build;
- **Docker:** monta as imagens do backend e do dashboard, sobe banco, API e
  dashboard com o `.env.example` e confere se respondem, inclusive pelo proxy
  do nginx.

Decisões no [ADR 008](docs/decisoes/008-testes-qualidade-e-ci.md).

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
│   │   ├── ingestao/        # ETL e agendador
│   │   └── indicadores/     # Consultas que cruzam domínios (sem tabelas)
│   ├── certs/               # Certificado intermediário do INEP
│   ├── config/settings/     # Configurações por ambiente
│   ├── Dockerfile           # Imagem da API e do agendador
│   ├── requirements.txt     # Dependências da aplicação
│   └── requirements-dev.txt # + testes e qualidade
├── data/                    # Arquivos baixados, fora do Docker (não versionados)
├── docs/
│   ├── decisoes/            # Decisões técnicas (ADRs)
│   ├── imagens/             # Capturas de tela
│   ├── marca/               # Logo e paleta
│   └── *.md                 # Dados, modelagem, ETL, API, identidade, requisitos
├── exploracao/              # Scripts de análise exploratória das fontes
├── frontend/                # Dashboard (React + TypeScript + Vite)
│   ├── Dockerfile           # Build de produção servido pelo nginx
│   ├── nginx.conf           # Arquivos do build e proxy para a API
│   └── src/
│       ├── api/             # Cliente da API, tipos e consultas
│       ├── componentes/     # Barra lateral, mapa, painel, gráficos
│       ├── hooks/           # Lógica de cada aba
│       ├── paginas/         # Abas, ficha do município e textos gerados
│       ├── estilos/         # Identidade visual em variáveis CSS
│       └── testes/
├── docker-compose.yml       # Banco, API, dashboard e agendador
├── .env.example             # Modelo das variáveis de ambiente
└── ruff.toml                # Configuração do linter
```

## Documentação

| Documento | Conteúdo |
|---|---|
| [Dados](docs/dados.md) | Fontes, problemas e tratamento, cuidados de interpretação, cálculo de cada indicador e análises descartadas |
| [Modelagem](docs/modelagem.md) | Diagrama e explicação do banco |
| [ETL](docs/etl.md) | Processo, validações, atualização automática e resultados |
| [API](docs/api.md) | Endpoints, exemplos, erros e desempenho |
| [Identidade visual](docs/identidade-visual.md) | Nome, logo, cores e fontes |
| [Decisões técnicas](docs/decisoes/README.md) | ADRs 001 a 014 |
| [Requisitos](docs/requisitos.md) | ETL, modelagem, API, dashboard e infraestrutura: onde cada requisito está implementado |
