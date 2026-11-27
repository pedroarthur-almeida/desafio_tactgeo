# API REST

API pública e **somente leitura** que disponibiliza os dados tratados pelo
ETL. Construída com Django REST Framework; as decisões estão no
[ADR 011](decisoes/011-api.md).

- **Base:** `/api/v1/`
- **Documentação interativa (Swagger):** `/api/docs/`
- **Documentação alternativa (Redoc):** `/api/redoc/`
- **Esquema OpenAPI:** `/api/schema/`

A documentação é gerada a partir do próprio código, então está sempre em dia
com os endpoints; o CI falha se o esquema tiver qualquer aviso.

## Sumário

- [Endpoints](#endpoints)
- [Parâmetros comuns](#parâmetros-comuns)
- [Exemplos](#exemplos)
- [Erros](#erros)
- [Segurança](#segurança)
- [Desempenho](#desempenho)
- [Testes](#testes)

---

## Endpoints

### Territórios

| Endpoint | Descrição | Filtros |
|---|---|---|
| `GET /regioes/` · `/regioes/{sigla}/` | Regiões | — |
| `GET /ufs/` · `/ufs/{sigla}/` | UFs, com a região | `regiao` |
| `GET /municipios/` · `/municipios/{codigo}/` | Municípios | `uf`, `regiao`, `busca` (parte do nome) |
| `GET /municipios/contornos/` | Contornos em GeoJSON (para o mapa) | `uf` (vazio = Brasil) |

### Educação

| Endpoint | Descrição | Filtros |
|---|---|---|
| `GET /ideb/municipios/` | IDEB por município, etapa, rede e ano (2005–2025), com motivo da ausência quando não divulgado | `uf`, `municipio`, `etapa`, `rede`, `ano`, `ano_min`, `ano_max`, `com_resultado` |
| `GET /ideb/oficial/` | IDEB oficial do Brasil, das regiões e das UFs | `abrangencia`, `uf`, `regiao`, `etapa`, `rede`, `ano`, `ano_min`, `ano_max` |
| `GET /ideb/ranking/` | Melhores ou piores municípios numa edição, com a variação desde a anterior | `ano`, `etapa`, `rede`, `uf`, `ordem` (`melhores`/`piores`), `limite` (1–100) |
| `GET /censo/municipios/` | Censo Escolar: totais por município, ano e rede | `uf`, `municipio`, `rede`, `ano`, `ano_min`, `ano_max` |
| `GET /censo/totais/` | Evolução dos totais (Brasil, UF ou município), com % de escolas com cada recurso e alunos por turma | `rede`, `uf`, `municipio` |
| `GET /escolas/` · `/escolas/{codigo}/` | Escolas; o detalhe traz os dados de cada ano do Censo | `uf`, `municipio`, `busca` |

### Socioeconômico

| Endpoint | Descrição | Filtros |
|---|---|---|
| `GET /populacao/` | População por município e ano (estimativa ou Censo) | `uf`, `municipio`, `ano`, `ano_min`, `ano_max`, `fonte` |
| `GET /pib/` | PIB por município e ano, com **PIB per capita** calculado na consulta | `uf`, `municipio`, `ano`, `ano_min`, `ano_max` |

### Indicadores (cruzam os domínios; base do dashboard)

| Endpoint | Descrição | Parâmetros |
|---|---|---|
| `GET /indicadores/resumo/` | Números dos cartões: IDEB mais recente por etapa (com variação e meta de 2021), matrículas e escolas, % de escolas públicas com internet para alunos por ano, população e PIB per capita | `uf` **ou** `municipio` (nenhum = Brasil) |
| `GET /indicadores/municipios/` | **Tabela analítica**: uma linha por município com IDEB, variação, variação atípica, meta de 2021, IDEB das três etapas, população, PIB per capita, infraestrutura e o **IDEB esperado pela riqueza** | `ano`, `etapa`, `rede`, `uf` |
| `GET /indicadores/municipios/{codigo}/` | **Ficha do município**: resumo, séries históricas e comparação com a UF e o Brasil | — |

### Transparência dos dados

| Endpoint | Descrição | Filtros |
|---|---|---|
| `GET /ingestao/execucoes/` | Histórico das execuções do ETL (sem detalhes internos) | `fonte`, `situacao` |
| `GET /status/` | API e banco no ar, e quando cada fonte foi atualizada | — |

## Parâmetros comuns

| Parâmetro | Valores |
|---|---|
| `etapa` | `AI` (anos iniciais), `AF` (anos finais), `EM` (ensino médio) |
| `rede` | `FEDERAL`, `ESTADUAL`, `MUNICIPAL`, `PRIVADA`, `PUBLICA` (federal + estadual + municipal), `TOTAL` |
| `uf` | Sigla, maiúscula ou minúscula (`PE`, `pe`) |
| `municipio` | Código IBGE de 7 dígitos (ex.: `2611606`, Recife) |
| `ordenar` | Campo de ordenação; `-` na frente para ordem decrescente (ex.: `ordenar=-ideb`) |
| `pagina`, `por_pagina` | Paginação das listagens (padrão 50, máximo 500 por página) |

Listagens paginadas respondem neste formato:

```json
{ "total": 185, "pagina": 1, "paginas": 4, "proxima": "…?pagina=2", "anterior": null, "resultados": [ … ] }
```

## Exemplos

Respostas reais, com os dados carregados.

**Os 3 maiores IDEB dos anos iniciais (rede pública) em Pernambuco, 2025:**

```
GET /api/v1/ideb/ranking/?uf=PE&limite=3
```
```json
{
  "total_municipios": 185,
  "resultados": [
    { "posicao": 1, "municipio": 2605103, "municipio_nome": "Custódia", "uf": "PE", "ideb": 8.4, "ideb_anterior": 8.6, "variacao": -0.2 },
    { "posicao": 2, "municipio": 2611903, "municipio_nome": "Rio Formoso", "uf": "PE", "ideb": 8.1, "ideb_anterior": 6.2, "variacao": 1.9 },
    { "posicao": 3, "municipio": 2604155, "municipio_nome": "Casinhas", "uf": "PE", "ideb": 8.0, "ideb_anterior": 8.0, "variacao": 0.0 }
  ]
}
```

**Resumo de Pernambuco (cartões):**

```
GET /api/v1/indicadores/resumo/?uf=PE
```
```json
{
  "recorte": { "abrangencia": "UF", "codigo": 26, "nome": "Pernambuco", "uf": "PE" },
  "ideb": [
    { "etapa": "AI", "rede": "PUBLICA", "ano": 2025, "ideb": 5.8, "ideb_anterior": 5.3, "variacao": 0.5, "ideb_2021": 5.1, "meta_2021": 5.1 },
    { "etapa": "AF", "rede": "PUBLICA", "ano": 2025, "ideb": 4.9, "ideb_anterior": 4.7, "variacao": 0.2, "ideb_2021": 4.7, "meta_2021": 4.4 },
    { "etapa": "EM", "rede": "ESTADUAL", "ano": 2025, "ideb": 4.7, "ideb_anterior": 4.5, "variacao": 0.2, "ideb_2021": 4.4, "meta_2021": 4.5 }
  ],
  "censo": {
    "ano": 2025, "escolas": 7968, "matriculas": 2076655, "matriculas_variacao_percentual": -2.1,
    "escolas_publicas_com_internet_alunos": { "2021": 25.0, "2022": 31.8, "2023": 36.5, "2024": 38.0, "2025": 37.0 }
  },
  "populacao": { "ano": 2026, "valor": 9583176 },
  "pib_per_capita": { "ano": 2022, "valor": 27136.54 }
}
```

O ensino médio aparece com a rede **estadual** porque o INEP não publica a
rede "Pública" do ensino médio por UF; a resposta informa a rede usada.

**Uma linha da tabela analítica (Recife):**

```
GET /api/v1/indicadores/municipios/?uf=PE
```
```json
{
  "municipio": 2611606, "municipio_nome": "Recife", "uf": "PE", "regiao": "NE",
  "ideb": 5.8, "ideb_anterior": 5.5, "variacao": 0.3, "variacao_atipica": false,
  "ideb_2021": 5.3, "meta_2021": 5.5, "atingiu_meta_2021": false,
  "ideb_por_etapa": { "AI": 5.8, "AF": 4.9, "EM": 4.6 },
  "populacao": 1588983, "pib_per_capita": 40350.57, "escolas": 498, "matriculas": 188273,
  "percentual_escolas_com": { "internet_alunos": 66.3, "biblioteca": 80.3, "laboratorio_ciencias": 18.7, "quadra": 38.4 },
  "ideb_esperado": 6.35, "diferenca_do_esperado": -0.55
}
```

A resposta traz também o modelo usado no "IDEB esperado" (ajustado sobre os
5.477 municípios com IDEB e PIB per capita, r = 0,27):

```json
{ "intercepto": 2.8177, "inclinacao": 0.3333, "r": 0.2722, "n": 5477,
  "descricao": "IDEB = intercepto + inclinacao × ln(PIB per capita), ajustado sobre todos os municípios" }
```

Recife tem IDEB 0,55 abaixo do que a sua riqueza faria prever. É uma
associação estatística, não uma relação de causa.

## Erros

Todos os erros têm o mesmo formato:

```json
{
  "erro": {
    "status": 400,
    "codigo": "parametros_invalidos",
    "mensagem": "Um ou mais parâmetros da requisição são inválidos.",
    "detalhes": { "ano": ["O IDEB é publicado em anos ímpares (2005, 2007, ..., 2025)."] }
  }
}
```

| Status | Código | Quando |
|---|---|---|
| 400 | `parametros_invalidos` | Filtro com valor inválido (ex.: `etapa=XX`, `ano=abc`, `limite=500`, `uf` e `municipio` juntos) |
| 404 | `nao_encontrado` | Recurso inexistente (ex.: município `9999999`) |
| 404 | `rota_nao_encontrada` | Endereço que não existe na API |
| 405 | `metodo_nao_permitido` | Qualquer método que não seja GET (a API é somente leitura) |
| 429 | `limite_de_requisicoes` | Limite de requisições atingido (`detalhes.aguarde_segundos`) |
| 500 | `erro_interno` | Erro inesperado; a mensagem não expõe detalhes internos (o rastro fica no log) |
| 503 | `banco_indisponivel` | `/status/` quando o banco não responde |

## Segurança

Seguindo o [ADR 007](decisoes/007-seguranca.md):

- **Somente leitura:** só `GET`; os dados entram apenas pelo ETL.
- **Sem autenticação nem sessão:** os dados são públicos; não há o que proteger
  com login, e a API não usa cookies.
- **Validação de todos os parâmetros**, com resposta 400 clara.
- **Limite de requisições** por IP (padrão 300 por minuto, configurável por
  `API_LIMITE_REQUISICOES`).
- **CORS restrito** à origem do dashboard (`CORS_ALLOWED_ORIGINS`).
- **Somente ORM**, sem SQL montado com texto do usuário.
- **Erros sem detalhes internos**; o histórico do ETL não expõe a mensagem de
  erro completa nem caminhos de arquivos do servidor.
- **Cabeçalhos de segurança e Content Security Policy** em todas as respostas.
  A página de documentação tem uma CSP própria, um pouco mais flexível
  (estilos inline), aplicada só a ela; seus arquivos são servidos pelo próprio
  backend, sem CDN externo.

## Desempenho

Medido com os dados reais (cerca de 1,85 milhão de linhas), servidor local:

| Endpoint | Tempo | Observação |
|---|---:|---|
| Listagens com filtros | 30–50 ms | `select_related` evita uma consulta por linha (testado) |
| `/indicadores/resumo/` | 90–140 ms | |
| `/indicadores/municipios/` (1ª vez) | 820 ms | Calcula a tabela e a regressão sobre 5.570 municípios |
| `/indicadores/municipios/` (cache) | 54 ms | |
| `/municipios/contornos/?uf=PE` | 52 ms → 26 ms com cache | 85 KB |

As respostas pesadas ficam em **cache** numa tabela do PostgreSQL
(compartilhada entre o servidor e o comando do ETL). O comando `ingerir`
limpa o cache sempre que carrega dados novos, então a API nunca serve dados
desatualizados.

## Testes

Cada app tem `tests/test_api.py` (47 testes de API), cobrindo filtros,
validação, formato de erro, somente leitura, CORS, cabeçalhos, documentação,
cálculos (ranking, totais, PIB per capita, resumo, regressão) e a ausência de
consultas por linha. Os testes usam uma base pequena e completa definida em
`backend/conftest.py`.
