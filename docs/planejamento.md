# Planejamento

Como li o desafio, em que ordem resolvi construir a plataforma e onde cada
requisito do enunciado está atendido.

## O desafio

Uma plataforma de indicadores educacionais e demográficos a partir de bases
públicas, cobrindo o caminho inteiro:

```
fontes públicas ──► ETL ──► PostgreSQL ──► API REST ──► dashboard
```

Stack: Django e Django REST Framework no backend, React no frontend
([ADR 001](decisoes/001-stack.md)).

## Referências do enunciado

O enunciado sugere as páginas de
[microdados do INEP](https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/microdados)
e de [downloads do IBGE](https://www.ibge.gov.br/estatisticas/downloads-estatisticas.html).
Do INEP, uso os resultados do IDEB e os microdados do Censo Escolar. Do IBGE,
uso as APIs, que entregam os mesmos dados das páginas de download num formato
estruturado.

Também traz dois exemplos de dashboard, um de cadeia de suprimentos (Power BI)
e um de call center (Plecto). Deles aproveitei a estrutura: cartões de
indicadores no topo, abas por tema, um filtro global no cabeçalho e gráficos
com o título em forma de pergunta ("Qual fornecedor gera mais receita?").

## Fontes

| Fonte | Acesso | Conteúdo |
|---|---|---|
| IBGE, API de Localidades | JSON | Regiões, UFs e municípios, com os códigos IBGE |
| IBGE, API SIDRA | JSON | População estimada (tabela 6579), população do Censo 2022 (4709) e PIB municipal (5938) |
| IBGE, API de Malhas | GeoJSON | Contorno dos municípios, para o mapa |
| INEP, resultados do IDEB (edição 2025) | .zip com .xlsx | IDEB, notas do SAEB, aprovação e metas de 2005 a 2025, por município e rede, e os valores oficiais por região, UF e Brasil |
| INEP, microdados do Censo Escolar (2021 a 2025) | .zip com .csv | Dados por escola: matrículas, turmas, docentes, rede e infraestrutura |

O INEP só publica arquivos; o IBGE tem APIs. A chave comum entre todas as
fontes é o código IBGE do município, de 7 dígitos. Os dados cobrem o Brasil
inteiro, e o dashboard abre em Pernambuco.

A análise de cada fonte está em [dados.md](dados.md) e a justificativa das
escolhas, no [ADR 004](decisoes/004-fontes-e-recortes-dos-dados.md).

## Ordem de trabalho

1. Preparação: repositório e teste das fontes.
2. Estrutura inicial: Docker com PostgreSQL e o projeto Django configurado por
   variáveis de ambiente.
3. Exploração dos dados: download e análise de cada fonte, levantando os
   problemas de qualidade antes de escrever o ETL.
4. Modelagem: arquitetura do backend, models com as restrições de
   integridade, diagrama, testes e CI.
5. ETL: ingestão idempotente, registro das execuções e logs.
6. API: consulta, filtros, detalhe, agregados, erros padronizados e
   documentação OpenAPI.
7. Dashboard: identidade visual, indicadores, gráficos, mapa e filtros.
8. Automação e Docker completo: atualização agendada dos dados e a aplicação
   inteira subindo com `docker compose up`.
9. Fechamento: revisão contra o enunciado e README final.

Cada parte foi feita numa branch própria (`feat/modelagem`, `feat/etl`,
`feat/api`, `feat/dashboard`...) e entrou na `main` por pull request, com o CI
rodando lint, checagem das migrations, checagem de segurança e testes
([ADR 008](decisoes/008-testes-qualidade-e-ci.md)). Os testes foram escritos
junto com cada parte, e não no final. O que aconteceu em cada uma está no
[diário](diario.md).

## Checklist do enunciado

### ETL

| Requisito | Onde |
|---|---|
| Ler as bases de dados | [etl.md](etl.md) |
| Tratar inconsistências, duplicidades e valores ausentes | [etl.md](etl.md#validações-e-descartes) |
| Padronizar e relacionar informações de fontes diferentes | Código IBGE como chave; nomes de UF do INEP mapeados para o IBGE ([dados.md](dados.md#como-as-fontes-se-relacionam)) |
| Armazenar os dados processados num banco | PostgreSQL; [resultado da carga](etl.md#resultado-da-carga) |
| Garantir a integridade em novas execuções | [etl.md](etl.md#idempotência) |

### Modelagem

| Requisito | Onde |
|---|---|
| Organização das entidades e relacionamentos | [modelagem.md](modelagem.md#diagrama) |
| Integridade e consistência | [restrições no banco](modelagem.md#integridade), todas com teste |
| Eficiência na recuperação e agregação | [modelagem.md](modelagem.md#desempenho) e [medições da API](api.md#desempenho) |
| Possibilidade de expansão | [modelagem.md](modelagem.md#expansão) |

### API

| Requisito | Onde |
|---|---|
| Consulta aos dados armazenados | [api.md](api.md#endpoints) |
| Filtros | Filtros, busca, ordenação e paginação em todas as listagens |
| Informações detalhadas | Detalhe de município e de escola; ficha completa do município |
| Indicadores e dados agregados | Resumo, ranking, totais do Censo, tabela por município, desigualdade, trajetória entre etapas, matrículas e cobertura ([api.md](api.md#indicadores)) |
| Tratamento de erros e validação | [api.md](api.md#erros) |

### Dashboard

| Requisito | Onde |
|---|---|
| Indicadores relevantes | Panorama (posição entre as UFs, desigualdade, internet, renda), Diagnóstico (nota e aprovação, aprova sem aprender, anos finais), Onde agir (alertas por município), Demografia e escola (matrículas por etapa, rede e porte), ficha do município; cálculos em [dados.md](dados.md#insights) |
| Gráficos e visualizações interativas | Mapa com três indicadores, distribuição por edição, curva de concentração, dispersões, gráfico de pontos, histograma, tabela de alertas, cascata, linhas com base 100, barras divergentes e evolução por etapa, com dica e clique que abre o município |
| Filtros para diferentes recortes | UF ou Brasil, etapa, rede e edição, guardados no endereço, com a cobertura de cada rede; na aba Explorar, busca, filtros combináveis, ordenação e exportação em CSV |
| Identidade visual consistente | [identidade-visual.md](identidade-visual.md), aplicada no dashboard (modo claro e escuro) |
| Layout responsivo | Barra lateral no desktop; topo com filtros no celular; tabelas com rolagem lateral |
| Organização e navegação | Cinco abas (Panorama, Diagnóstico, Onde agir, Demografia e escola, Explorar), painel lateral e ficha completa do município |

### Diferenciais

| Diferencial | Onde |
|---|---|
| Docker | Banco, API, dashboard e agendador em containers ([ADR 013](decisoes/013-docker-e-atualizacao-automatica.md)); imagem montada e testada no CI |
| Testes automatizados | Backend: modelagem, segurança, ETL e API. Dashboard: textos, cálculos e interação da aba Explorar (Vitest e Testing Library) |
| Documentação da API | Swagger em `/api/docs/`, com o esquema validado no CI |
| Logs do processo de ingestão | Tabela `ExecucaoIngestao` (também em `/api/v1/ingestao/execucoes/`) e `ingestao.log` com rotação |
| Atualização automática dos dados | Serviço `agendador`: `ingerir --todas --atualizar-arquivos` uma vez por mês; fontes sem mudança são puladas pelo hash |

### Entrega

| Item | Onde |
|---|---|
| Código-fonte | Este repositório |
| Scripts de processamento e ingestão | `backend/apps/ingestao/` ([etl.md](etl.md)) |
| Diagrama do banco | [modelagem.md](modelagem.md#diagrama) |
| README com instalação e execução | [README](../README.md) |
| Arquitetura e decisões técnicas | [README](../README.md#arquitetura) e [decisões](decisoes/README.md) |
