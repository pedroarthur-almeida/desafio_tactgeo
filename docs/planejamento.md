# Planejamento

Este documento registra como o desafio foi interpretado, como o trabalho foi
dividido em etapas e onde cada requisito do enunciado é atendido.

## Interpretação do desafio

O desafio pede uma plataforma de análise de indicadores **educacionais e
demográficos** a partir de bases públicas, cobrindo o fluxo completo:

```
fontes públicas ──► ETL ──► PostgreSQL ──► API REST ──► dashboard
```

A escolha das tecnologias é livre, mas a vaga pede conhecimento em **React,
Django e API REST**; a stack segue essa direção (ver
[ADR 001](decisoes/001-stack.md)).

## Referências do enunciado

O enunciado traz quatro links de referência:

- **Sugestões de dados:** a página de
  [microdados do INEP](https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/microdados)
  e a página de [downloads de estatísticas do IBGE](https://www.ibge.gov.br/estatisticas/downloads-estatisticas.html).
  As fontes escolhidas vêm dessas duas instituições. Do INEP usamos os
  microdados do Censo Escolar e os resultados do IDEB. Do IBGE usamos as APIs,
  que entregam os mesmos dados das páginas de download em formato estruturado.
- **Exemplos de dashboard:** um painel de cadeia de suprimentos (Power BI) e um
  painel de call center (Plecto). Padrões observados que servem de guia:
  - uma linha de **cartões de indicadores** no topo, com valor em destaque e
    informação complementar (mínimo/máximo, tendência com seta);
  - **abas** para separar temas e um **filtro global** no cabeçalho;
  - gráficos com **títulos em forma de pergunta** ("Qual fornecedor gera mais
    receita?"), cada um respondendo a uma questão;
  - predominância de **barras ordenadas** para rankings, rosca para
    composição e uma **tabela com mapa de calor** para cruzar duas dimensões;
  - paleta restrita, de uma cor principal com variações de tom.

## Fontes de dados

Todas as fontes abaixo foram testadas antes de serem escolhidas.

| Fonte | Forma de acesso | Conteúdo |
|---|---|---|
| IBGE – API de Localidades | API REST (JSON) | Regiões, UFs e municípios, com seus códigos IBGE |
| IBGE – API SIDRA | API REST (JSON) | População estimada (tabela 6579), população do Censo 2022 (tabela 4709), PIB municipal (tabela 5938) |
| IBGE – API de Malhas | API REST (GeoJSON) | Contorno dos municípios, para o mapa |
| INEP – Resultados do IDEB (edição 2025) | Arquivo (.zip com .xlsx) | IDEB, notas do SAEB, taxa de aprovação e metas, 2005–2025, por município e rede; valores oficiais por região/UF e Brasil |
| INEP – Microdados do Censo Escolar (2021–2025) | Arquivo (.zip com .csv) | Dados por escola: matrículas, turmas, docentes, rede, infraestrutura |

O INEP não oferece API, apenas arquivos para download. O IBGE oferece APIs.
Combinar os dois tipos atende ao requisito de relacionar fontes com estruturas
distintas. A chave comum entre as fontes é o **código IBGE do município**
(7 dígitos).

**Recorte:** dados de todo o Brasil, com filtro por UF no dashboard
e Pernambuco como seleção inicial.

A análise detalhada de cada fonte, os problemas encontrados e o tratamento
previsto estão em [dados.md](dados.md); a justificativa das escolhas, no
[ADR 004](decisoes/004-fontes-e-recortes-dos-dados.md).

## Etapas

| # | Etapa | Entregas |
|---|---|---|
| 0 | Preparação | Repositório, `.gitignore`, instalação do Docker |
| 1 | Fundação | Estrutura de pastas, README inicial, `docker-compose` com PostgreSQL, projeto Django configurado por variáveis de ambiente |
| 2 | Exploração dos dados | Download e análise de cada fonte; levantamento dos problemas de qualidade; `docs/dados.md` |
| 3 | Modelagem | Arquitetura do backend (settings por ambiente, apps por domínio, segurança, testes e CI); models, migrations, restrições de unicidade e índices; diagrama do banco; `docs/modelagem.md`; testes das restrições |
| 4 | ETL | Comandos de ingestão (extração, transformação, carga), carga idempotente (*upsert*), registro de execuções, logs, testes |
| 5 | API | Listagens, detalhe, agregados, filtros, validação, erros padronizados, paginação, limite de requisições, CORS, documentação OpenAPI/Swagger, testes |
| 6 | Dashboard | Identidade visual (nome, logo, paleta, tipografia; `docs/identidade-visual.md`), indicadores e insights, gráficos, mapa, filtros, layout responsivo, ESLint |
| 7 | Automação e Docker completo | Atualização agendada dos dados; aplicação inteira com `docker compose up`; montagem das imagens no CI |
| 8 | Fechamento | Revisão contra a checklist abaixo, README final, limitações e próximos passos |

O andamento de cada etapa fica registrado no [diário de desenvolvimento](diario.md).

### Fluxo de trabalho

- **Uma branch por etapa** (`feat/modelagem`, `feat/etl`, `feat/api`,
  `feat/dashboard`, ...), unida à `main` por Pull Request.
- **Integração contínua** (GitHub Actions) a cada push na `main` e a cada Pull
  Request: lint, migrations em dia, checagem de segurança de produção e testes
  ([ADR 008](decisoes/008-testes-qualidade-e-ci.md)).
- **Testes escritos junto com cada parte**, e não em uma etapa separada.

## Checklist do enunciado

Cada requisito do enunciado aparece abaixo com a etapa responsável por ele.
A coluna "Situação" é atualizada ao longo do projeto.

### 3.1 Extração, transformação e ingestão (ETL)

| Requisito | Etapa | Situação |
|---|---|---|
| Ler as bases de dados | 2, 4 | ✅ [etl.md](etl.md) |
| Identificar e tratar inconsistências, duplicidades e valores ausentes | 2, 4 | ✅ [validações e descartes](etl.md#validações-e-descartes) |
| Padronizar e relacionar informações de diferentes fontes | 2, 4 | ✅ código IBGE como chave; nomes de UF mapeados |
| Armazenar os dados processados em um banco de dados | 1, 3, 4 | ✅ 1,8 milhão de linhas carregadas ([resultado](etl.md#resultado-da-carga)) |
| Garantir a integridade dos dados em novas execuções da ingestão | 3, 4 | ✅ [idempotência](etl.md#idempotência) testada e verificada com dados reais |

### 3.2 Modelagem de dados

| Requisito | Etapa | Situação |
|---|---|---|
| Organização das entidades e relacionamentos | 3 | ✅ [modelagem.md](modelagem.md#organização-das-entidades-e-relacionamentos) |
| Integridade e consistência | 3 | ✅ restrições no banco, todas testadas |
| Eficiência na recuperação e agregação | 3, 5 | ✅ medida com dados reais ([desempenho](api.md#desempenho)) |
| Possibilidade de expansão | 3 | ✅ [modelagem.md](modelagem.md#possibilidade-de-expansão) |

### 3.3 Backend (API REST)

| Requisito | Etapa | Situação |
|---|---|---|
| Consulta aos dados armazenados | 5 | ✅ [api.md](api.md#endpoints) |
| Aplicação de filtros | 5 | ✅ filtros, busca, ordenação e paginação |
| Recuperação de informações detalhadas | 5 | ✅ detalhes de município, escola e ficha completa do município |
| Indicadores e dados agregados | 5 | ✅ resumo, ranking, totais, tabela analítica |
| Tratamento de erros e validação das requisições | 5 | ✅ [formato único de erro](api.md#erros) |

### 3.4 Frontend (dashboard)

| Requisito | Etapa | Situação |
|---|---|---|
| Indicadores relevantes | 6 | ⬜ |
| Gráficos e visualizações interativas | 6 | ⬜ |
| Filtros para diferentes recortes | 6 | ⬜ |
| Identidade visual consistente | 6 | 🟨 [identidade definida](identidade-visual.md); falta aplicar no dashboard |
| Layout responsivo | 6 | ⬜ |
| Boa organização e navegação | 6 | ⬜ |

### 4. Tecnologias

| Requisito | Etapa | Situação |
|---|---|---|
| Decisões técnicas justificadas na documentação | todas | 🟨 em andamento ([decisões](decisoes/README.md)) |

### Extras adotados (além do enunciado)

| Item | Etapa | Situação |
|---|---|---|
| Integração contínua (GitHub Actions) | 3 | ✅ |
| Linter e formatador (Ruff; ESLint no frontend) | 3, 6 | 🟨 backend |
| Checagem de segurança de produção automatizada | 3 | ✅ |
| Medição de cobertura de testes | 3 | ✅ |

### 5. Diferenciais

| Diferencial | Etapa | Situação |
|---|---|---|
| Docker | 1, 7 | 🟨 banco em container |
| Testes automatizados | 3 a 6 | 🟨 174 testes, 87% de cobertura (modelagem, segurança, ETL, API); falta o dashboard |
| Documentação da API | 5 | ✅ Swagger em `/api/docs/`, validado no CI |
| Logs do processo de ingestão | 4 | ✅ `ExecucaoIngestao` + `logs/ingestao.log` |
| Atualização automática dos dados | 7 | ⬜ |

### 6. Critérios de avaliação

| Critério | Onde é atendido | Situação |
|---|---|---|
| Qualidade do processamento e da ingestão dos dados | Etapas 2 e 4; [dados.md](dados.md), [etl.md](etl.md) | ✅ totais iguais aos oficiais |
| Coerência da modelagem do banco | Etapa 3; [modelagem.md](modelagem.md), [ADR 009](decisoes/009-modelagem-do-banco.md) | ✅ |
| Organização e arquitetura da aplicação | Todas; README; [ADR 006](decisoes/006-arquitetura-do-backend.md) | 🟨 arquitetura do backend definida |
| Qualidade e legibilidade do código | Todas; [ADR 008](decisoes/008-testes-qualidade-e-ci.md) | 🟨 Ruff e CI ativos |
| Funcionalidade e consistência da API | Etapa 5; [api.md](api.md), [ADR 011](decisoes/011-api.md) | ✅ |
| Qualidade visual e usabilidade do dashboard | Etapa 6 | ⬜ |
| Capacidade de interpretar os dados e produzir informações relevantes | Etapas 2 e 6; [perguntas e conclusões](dados.md#perguntas-que-os-dados-respondem) | 🟨 conclusões levantadas |
| Documentação e justificativa das decisões técnicas | Todas; [decisões](decisoes/README.md), [diário](diario.md) | 🟨 em andamento |

### 7. Entrega

| Item | Etapa | Situação |
|---|---|---|
| Código-fonte da aplicação | todas | 🟨 em andamento |
| Scripts de processamento e ingestão | 4 | ✅ `backend/apps/ingestao/` ([etl.md](etl.md)) |
| Diagrama da modelagem do banco | 3 | ✅ [modelagem.md](modelagem.md#diagrama) |
| README com instalação e execução | 1, 8 | 🟨 versão inicial |
| Descrição da arquitetura e das decisões técnicas | todas | 🟨 em andamento |

Legenda: ⬜ pendente · 🟨 parcial · ✅ concluído
