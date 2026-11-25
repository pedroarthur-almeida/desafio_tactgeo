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

## Fontes de dados

Todas as fontes abaixo foram testadas antes de serem escolhidas.

| Fonte | Forma de acesso | Conteúdo |
|---|---|---|
| IBGE – API de Localidades | API REST (JSON) | Regiões, UFs e municípios, com seus códigos IBGE |
| IBGE – API SIDRA | API REST (JSON) | População estimada (tabela 6579), população do Censo 2022 (tabela 4709), PIB municipal (tabela 5938) |
| IBGE – API de Malhas | API REST (GeoJSON) | Contorno dos municípios, para o mapa |
| INEP – Resultados do IDEB | Arquivo (.zip com .xlsx) | IDEB, notas do SAEB, taxa de aprovação e metas por município e rede |
| INEP – Microdados do Censo Escolar | Arquivo (.zip com .csv) | Dados por escola: matrículas, rede, infraestrutura |

O INEP não oferece API, apenas arquivos para download. O IBGE oferece APIs.
Combinar os dois tipos atende ao requisito de relacionar fontes com estruturas
distintas. A chave comum entre as fontes é o **código IBGE do município**
(7 dígitos).

Primeiras observações sobre os arquivos do IDEB (detalhadas na etapa 2):

- 9 linhas de cabeçalho decorativo antes dos dados e cabeçalho em dois níveis;
- formato "largo": os anos estão em colunas (`VL_APROVACAO_2017`, `VL_APROVACAO_2019`, ...);
- valores ausentes representados por `"-"`;
- cada município aparece uma vez por rede (Estadual, Municipal, Pública, ...).

**Recorte:** dados de todo o Brasil, com filtro por UF no dashboard
e Pernambuco como seleção inicial.

## Etapas

| # | Etapa | Entregas |
|---|---|---|
| 0 | Preparação | Repositório, `.gitignore`, instalação do Docker |
| 1 | Fundação | Estrutura de pastas, README inicial, `docker-compose` com PostgreSQL, projeto Django configurado por variáveis de ambiente |
| 2 | Exploração dos dados | Download e análise de cada fonte; levantamento dos problemas de qualidade; `docs/dados.md` |
| 3 | Modelagem | Models, migrations, restrições de unicidade e índices; diagrama do banco; `docs/modelagem.md` |
| 4 | ETL | Comandos de ingestão (extração, transformação, carga), carga idempotente (*upsert*), registro de execuções, logs, testes |
| 5 | API | Listagens, detalhe, agregados, filtros, validação, erros padronizados, paginação, documentação OpenAPI/Swagger, testes |
| 6 | Dashboard | Indicadores principais, gráficos, mapa, filtros, identidade visual, layout responsivo |
| 7 | Automação e Docker completo | Atualização agendada dos dados; aplicação inteira com `docker compose up` |
| 8 | Fechamento | Revisão contra a checklist abaixo, README final, limitações e próximos passos |

O andamento de cada etapa fica registrado no [diário de desenvolvimento](diario.md).

## Checklist do enunciado

Cada requisito do enunciado aparece abaixo com a etapa responsável por ele.
A coluna "Situação" é atualizada ao longo do projeto.

### 3.1 Extração, transformação e ingestão (ETL)

| Requisito | Etapa | Situação |
|---|---|---|
| Ler as bases de dados | 2, 4 | ⬜ |
| Identificar e tratar inconsistências, duplicidades e valores ausentes | 2, 4 | ⬜ |
| Padronizar e relacionar informações de diferentes fontes | 4 | ⬜ |
| Armazenar os dados processados em um banco de dados | 1, 4 | 🟨 banco pronto |
| Garantir a integridade dos dados em novas execuções da ingestão | 3, 4 | ⬜ |

### 3.2 Modelagem de dados

| Requisito | Etapa | Situação |
|---|---|---|
| Organização das entidades e relacionamentos | 3 | ⬜ |
| Integridade e consistência | 3 | ⬜ |
| Eficiência na recuperação e agregação | 3 | ⬜ |
| Possibilidade de expansão | 3 | ⬜ |

### 3.3 Backend (API REST)

| Requisito | Etapa | Situação |
|---|---|---|
| Consulta aos dados armazenados | 5 | ⬜ |
| Aplicação de filtros | 5 | ⬜ |
| Recuperação de informações detalhadas | 5 | ⬜ |
| Indicadores e dados agregados | 5 | ⬜ |
| Tratamento de erros e validação das requisições | 5 | ⬜ |

### 3.4 Frontend (dashboard)

| Requisito | Etapa | Situação |
|---|---|---|
| Indicadores relevantes | 6 | ⬜ |
| Gráficos e visualizações interativas | 6 | ⬜ |
| Filtros para diferentes recortes | 6 | ⬜ |
| Identidade visual consistente | 6 | ⬜ |
| Layout responsivo | 6 | ⬜ |
| Boa organização e navegação | 6 | ⬜ |

### 4. Tecnologias

| Requisito | Etapa | Situação |
|---|---|---|
| Decisões técnicas justificadas na documentação | todas | 🟨 em andamento ([decisões](decisoes/README.md)) |

### 5. Diferenciais

| Diferencial | Etapa | Situação |
|---|---|---|
| Docker | 1, 7 | 🟨 banco em container |
| Testes automatizados | 4, 5 | ⬜ |
| Documentação da API | 5 | ⬜ |
| Logs do processo de ingestão | 4 | ⬜ |
| Atualização automática dos dados | 7 | ⬜ |

### 7. Entrega

| Item | Etapa | Situação |
|---|---|---|
| Código-fonte da aplicação | todas | 🟨 em andamento |
| Scripts de processamento e ingestão | 4 | ⬜ |
| Diagrama da modelagem do banco | 3 | ⬜ |
| README com instalação e execução | 1, 8 | 🟨 versão inicial |
| Descrição da arquitetura e das decisões técnicas | todas | 🟨 em andamento |

Legenda: ⬜ pendente · 🟨 parcial · ✅ concluído
