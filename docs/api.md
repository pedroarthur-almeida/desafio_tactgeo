# API

API REST somente leitura, feita com Django REST Framework. As decisões estão
no [ADR 011](decisoes/011-api.md).

| Endereço | O que é |
|---|---|
| `/api/v1/` | Base da API |
| `/api/docs/` | Documentação interativa (Swagger) |
| `/api/redoc/` | Documentação em Redoc |
| `/api/schema/` | Esquema OpenAPI |

A documentação é gerada a partir do código, então acompanha os endpoints. O
CI falha se o esquema tiver qualquer aviso.

## Endpoints

Todos os caminhos abaixo são relativos a `/api/v1/` e aceitam só `GET`.

### Territórios

| Endpoint | Descrição | Filtros |
|---|---|---|
| `regioes/`, `regioes/{sigla}/` | Regiões | |
| `ufs/`, `ufs/{sigla}/` | UFs, com a região | `regiao` |
| `municipios/`, `municipios/{codigo}/` | Municípios | `uf`, `regiao`, `busca` (parte do nome) |
| `municipios/contornos/` | Contornos em GeoJSON, para o mapa | `uf` (sem ele, o Brasil inteiro) |

### Educação

| Endpoint | Descrição | Filtros |
|---|---|---|
| `ideb/municipios/` | IDEB por município, etapa, rede e ano (2005 a 2025), com o motivo quando o resultado não foi divulgado | `uf`, `municipio`, `etapa`, `rede`, `ano`, `ano_min`, `ano_max`, `com_resultado` |
| `ideb/oficial/` | IDEB oficial do Brasil, das regiões e das UFs | `abrangencia`, `uf`, `regiao`, `etapa`, `rede`, `ano`, `ano_min`, `ano_max` |
| `ideb/ranking/` | Melhores ou piores municípios de uma edição, com a variação em relação à anterior | `ano`, `etapa`, `rede`, `uf`, `ordem` (`melhores` ou `piores`), `limite` (1 a 100) |
| `censo/municipios/` | Totais do Censo Escolar por município, ano e rede | `uf`, `municipio`, `rede`, `ano`, `ano_min`, `ano_max` |
| `censo/totais/` | Evolução dos totais do Brasil, de uma UF ou de um município, com o percentual de escolas com cada recurso e a média de alunos por turma | `rede`, `uf`, `municipio` |
| `escolas/`, `escolas/{codigo}/` | Escolas; o detalhe traz os dados de cada ano do Censo | `uf`, `municipio`, `busca` |

### População e PIB

| Endpoint | Descrição | Filtros |
|---|---|---|
| `populacao/` | População por município e ano (estimativa ou Censo) | `uf`, `municipio`, `ano`, `ano_min`, `ano_max`, `fonte` |
| `pib/` | PIB por município e ano, com o PIB per capita | `uf`, `municipio`, `ano`, `ano_min`, `ano_max` |

### Indicadores

Estes endpoints cruzam as fontes e entregam o que o dashboard precisa sem
cálculos no navegador.

| Endpoint | Descrição | Parâmetros |
|---|---|---|
| `indicadores/resumo/` | Números dos cartões: IDEB mais recente de cada etapa (com variação e meta de 2021), matrículas, escolas, percentual de escolas públicas com internet para os alunos, população e PIB per capita | `uf` ou `municipio`; sem nenhum dos dois, o Brasil |
| `indicadores/municipios/` | Uma linha por município com IDEB, variação, meta de 2021, IDEB das três etapas, população, PIB per capita, infraestrutura e o IDEB esperado pela riqueza do município | `ano`, `etapa`, `rede`, `uf` |
| `indicadores/municipios/{codigo}/` | Ficha do município: resumo, séries históricas e comparação com a UF e o Brasil | |

### ETL

| Endpoint | Descrição | Filtros |
|---|---|---|
| `ingestao/execucoes/` | Histórico das execuções do ETL, sem detalhes internos | `fonte`, `situacao` |
| `status/` | Se a API e o banco estão no ar e quando cada fonte foi atualizada | |

## Parâmetros

| Parâmetro | Valores |
|---|---|
| `etapa` | `AI` (anos iniciais), `AF` (anos finais), `EM` (ensino médio) |
| `rede` | `FEDERAL`, `ESTADUAL`, `MUNICIPAL`, `PRIVADA`, `PUBLICA` (federal + estadual + municipal), `TOTAL` |
| `uf` | Sigla, em maiúsculas ou minúsculas |
| `municipio` | Código IBGE de 7 dígitos, por exemplo `2611606` (Recife) |
| `ordenar` | Campo de ordenação, com `-` na frente para ordem decrescente: `ordenar=-ideb` |
| `pagina`, `por_pagina` | Paginação das listagens: 50 por página por padrão, no máximo 500 |

As listagens respondem neste formato:

```json
{ "total": 185, "pagina": 1, "paginas": 4, "proxima": "…?pagina=2", "anterior": null, "resultados": [ … ] }
```

## Exemplos

Respostas reais, com os dados carregados.

Os três maiores IDEB dos anos iniciais (rede pública) em Pernambuco, em 2025:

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

Resumo de Pernambuco, usado nos cartões:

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

O ensino médio vem com a rede estadual porque o INEP não publica a rede
pública do ensino médio por UF. O campo `rede` diz qual foi usada.

Uma linha da tabela por município (Recife):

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

A mesma resposta traz o modelo usado no IDEB esperado, ajustado sobre os
5.477 municípios com IDEB e PIB per capita:

```json
{ "intercepto": 2.8177, "inclinacao": 0.3333, "r": 0.2722, "n": 5477,
  "descricao": "IDEB = intercepto + inclinacao × ln(PIB per capita), ajustado sobre todos os municípios" }
```

Pelo modelo, Recife tem IDEB 0,55 abaixo do que a riqueza do município faria
esperar. É uma associação estatística (r = 0,27), não uma relação de causa.

## Erros

Todo erro tem o mesmo formato:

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
| 400 | `parametros_invalidos` | Filtro com valor inválido: `etapa=XX`, `ano=abc`, `limite=500`, `uf` e `municipio` juntos |
| 404 | `nao_encontrado` | Recurso inexistente, como o município `9999999` |
| 404 | `rota_nao_encontrada` | Endereço que não existe na API |
| 405 | `metodo_nao_permitido` | Qualquer método além de `GET` |
| 429 | `limite_de_requisicoes` | Limite de requisições atingido; `detalhes.aguarde_segundos` diz quanto esperar |
| 500 | `erro_interno` | Erro inesperado; a resposta não expõe detalhes, e o rastro vai para o log |
| 503 | `banco_indisponivel` | Só em `/status/`, quando o banco não responde |

## Segurança

O [ADR 007](decisoes/007-seguranca.md) tem o quadro completo. Na API:

- Só `GET`. Os dados entram apenas pelo ETL.
- Sem autenticação nem sessão: os dados são públicos e a API não usa cookies.
- Todo parâmetro é validado, com resposta 400 quando inválido.
- Limite de requisições por IP, 300 por minuto por padrão
  (`API_LIMITE_REQUISICOES`).
- CORS liberado só para a origem do dashboard (`CORS_ALLOWED_ORIGINS`).
- Consultas só pelo ORM, sem SQL montado com texto vindo da requisição.
- Nenhum erro expõe detalhes internos. O histórico do ETL não mostra a
  mensagem de erro completa nem caminhos de arquivos do servidor.
- Cabeçalhos de segurança e Content Security Policy em todas as respostas. A
  página do Swagger tem uma CSP própria, um pouco mais permissiva (estilos
  inline), e os arquivos dela são servidos pelo próprio backend, sem CDN.

## Desempenho

Medido no servidor local, com os dados reais (cerca de 1,85 milhão de
linhas):

| Endpoint | Tempo | Observação |
|---|---:|---|
| Listagens com filtros | 30 a 50 ms | `select_related` evita uma consulta por linha, e há teste para isso |
| `indicadores/resumo/` | 90 a 140 ms | |
| `indicadores/municipios/`, primeira chamada | 820 ms | Monta a tabela e ajusta a regressão sobre 5.570 municípios |
| `indicadores/municipios/`, com cache | 54 ms | |
| `municipios/contornos/?uf=PE` | 52 ms, 26 ms com cache | 85 KB |

As respostas pesadas ficam em cache numa tabela do PostgreSQL (`cache_api`,
criada com `python manage.py createcachetable`). O cache é compartilhado entre
o servidor e o comando do ETL, que o limpa depois de cada carga com sucesso.

## Testes

Cada app tem um `tests/test_api.py`. Eles cobrem filtros, validação, formato
de erro, recusa de métodos de escrita, CORS, cabeçalhos, a documentação, os
cálculos (ranking, totais, PIB per capita, resumo, regressão) e a ausência de
consultas por linha. A base de teste, pequena mas completa, fica em
`backend/conftest.py`.
