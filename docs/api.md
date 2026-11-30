# API

API REST somente leitura (Django REST Framework). Decisões no
[ADR 011](decisoes/011-api.md).

| Endereço | O que é |
|---|---|
| `/api/v1/` | Base da API |
| `/api/docs/` | Documentação interativa (Swagger) |
| `/api/redoc/` | Documentação em Redoc |
| `/api/schema/` | Esquema OpenAPI |

Esquema gerado a partir do código (`drf-spectacular`), validado no CI sem
avisos.

## Endpoints

Caminhos relativos a `/api/v1/`. Só `GET`.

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

Consultas que cruzam fontes, usadas pelo dashboard.

| Endpoint | Descrição | Parâmetros |
|---|---|---|
| `indicadores/resumo/` | Números dos cartões: IDEB mais recente de cada etapa (com variação e meta de 2021), matrículas, escolas, percentual de escolas públicas com internet para os alunos, alunos da rede pública em escolas sem internet, população e PIB per capita | `uf` ou `municipio` (sem nenhum dos dois, o Brasil); `ano`: Censo, população e PIB da edição ou do ano anterior mais próximo |
| `indicadores/municipios/` | Uma linha por município com IDEB, nota e aprovação, variação, meta de 2021, IDEB das três etapas, população, PIB per capita, infraestrutura, alunos em escolas sem internet, variação das matrículas do ensino regular, municípios parecidos com IDEB maior e o IDEB esperado pela riqueza (no país e na UF) | `ano`, `etapa`, `rede`, `uf`, `municipio` (só a linha dele), `detalhes=false` (sem `pares` e `percentual_escolas_com`) |
| `indicadores/desigualdade/` | Por edição do IDEB: 10º percentil, mediana, 90º percentil e amplitude entre os municípios do recorte e do Brasil; com `uf`, a série de cada município | `etapa`, `rede`, `uf` |
| `indicadores/trajetoria/` | Por edição, a posição (0 a 100) de cada município entre todos do país nos anos iniciais e nos anos finais; `recorrente` marca quem perdeu 20 posições ou mais em 3 das 4 últimas edições | `rede`, `uf` |
| `indicadores/cobertura/` | Quantos municípios do recorte têm IDEB em cada etapa e rede da edição, e o total de municípios | `ano`, `uf` |
| `indicadores/matriculas/` | Série do Censo Escolar de 2022 até `ano`: matrículas por etapa (todas as redes), ensino regular da rede pública e da privada (recorte e Brasil), escolas e docentes; variação do ensino regular por porte do município; com `uf`, a variação da rede pública em cada município | `uf`, `ano` |
| `indicadores/municipios/{codigo}/` | Ficha do município: resumo, séries históricas (IDEB, Censo Escolar, população e PIB), IDEB oficial da UF e do Brasil em todas as edições e redes, e comparação com a UF e o Brasil na edição mais recente | |

### ETL

| Endpoint | Descrição | Filtros |
|---|---|---|
| `ingestao/execucoes/` | Histórico das execuções do ETL, sem detalhes internos | `fonte`, `situacao` |
| `status/` | Se a API e o banco estão no ar, quando cada fonte foi atualizada (nulo: ainda não carregada) e quais estão carregando agora (`em_andamento`) | |

## Parâmetros

| Parâmetro | Valores |
|---|---|
| `etapa` | `AI` (anos iniciais), `AF` (anos finais), `EM` (ensino médio) |
| `rede` | `FEDERAL`, `ESTADUAL`, `MUNICIPAL`, `PRIVADA`, `PUBLICA` (federal + estadual + municipal), `TOTAL` |
| `uf` | Sigla, em maiúsculas ou minúsculas |
| `municipio` | Código IBGE de 7 dígitos, por exemplo `2611606` (Recife) |
| `ordenar` | Campo de ordenação, com `-` na frente para ordem decrescente: `ordenar=-ideb` |
| `pagina`, `por_pagina` | Paginação das listagens: 50 por página por padrão, no máximo 500 |

Formato das listagens:

```json
{ "total": 185, "pagina": 1, "paginas": 4, "proxima": "…?pagina=2", "anterior": null, "resultados": [ … ] }
```

## Exemplos

Respostas reais, com os dados carregados.

Maiores IDEB dos anos iniciais (rede pública) em Pernambuco, 2025:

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

Resumo de Pernambuco (cartões):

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
    "escolas_publicas_com_internet_alunos": { "2021": 25.0, "2022": 31.8, "2023": 36.5, "2024": 38.0, "2025": 37.0 },
    "alunos_publica_sem_internet": { "alunos": 1580128, "sem_internet": 757029, "percentual": 47.9, "percentual_sem_conexao": 1.1 }
  },
  "populacao": { "ano": 2026, "valor": 9583176 },
  "pib_per_capita": { "ano": 2022, "valor": 27136.54 }
}
```

Ensino médio com rede estadual: o INEP não publica a rede pública do ensino
médio por UF. O campo `rede` indica a rede usada.

Linha da tabela por município (Recife):

```
GET /api/v1/indicadores/municipios/?uf=PE
```
```json
{
  "municipio": 2611606, "municipio_nome": "Recife", "uf": "PE", "regiao": "NE",
  "ideb": 5.8, "ideb_anterior": 5.5, "variacao": 0.3, "variacao_atipica": false,
  "ideb_2021": 5.3, "meta_2021": 5.5, "atingiu_meta_2021": false,
  "ideb_por_etapa": { "AI": 5.8, "AF": 4.9, "EM": 4.6 },
  "nota_media": 5.846073, "rendimento": 0.992991, "aprova_sem_aprender": false,
  "populacao": 1588376, "pib_per_capita": 40350.57, "escolas": 498, "matriculas": 188273,
  "percentual_escolas_com": { "internet_alunos": 66.3, "biblioteca": 80.3, "laboratorio_ciencias": 18.7, "quadra": 38.4 },
  "alunos": 188273, "alunos_sem_internet": 41267, "variacao_matriculas_regulares": 1.2,
  "ideb_esperado_na_uf": 5.96, "diferenca_do_esperado_na_uf": -0.16,
  "ideb_esperado": 6.35, "diferenca_do_esperado": -0.55,
  "pares": []
}
```

`diferenca_do_esperado_na_uf = -0.16`: o IDEB de Recife está 0,16 ponto
abaixo do que têm os municípios de mesma riqueza em Pernambuco. É a
comparação usada pelo dashboard. A resposta traz os dois ajustes:

```json
"modelo_na_uf": { "inclinacao": 0.0857, "n": 5476, "minimo_por_uf": 10,
  "descricao": "IDEB = intercepto da UF + inclinacao × ln(PIB per capita); compara com municípios de mesma riqueza na mesma UF" },
"modelo": { "intercepto": 2.8177, "inclinacao": 0.3333, "r": 0.2722, "n": 5477,
  "descricao": "IDEB = intercepto + inclinacao × ln(PIB per capita), ajustado sobre todos os municípios" }
```

A reta nacional (`modelo`) fica como referência: ela mistura a política de
cada estado com a do município, e por isso o painel não a usa
([dados.md](dados.md#análises-descartadas)). Nos dois casos, é associação
estatística, não causalidade.

### Campos de `indicadores/municipios/`

| Campo | Significado |
|---|---|
| `nota_media`, `rendimento` | Componentes do IDEB: nota média padronizada do SAEB (0 a 10) e indicador de rendimento (0 a 1) |
| `aprova_sem_aprender` | Rendimento de 0,98 ou mais com nota no quartil inferior do país |
| `alunos`, `alunos_sem_internet` | Matrículas nas escolas da rede e, delas, as que estão em escolas sem internet para os alunos (Censo do ano do IDEB) |
| `variacao_matriculas_regulares` | Variação percentual das matrículas do ensino regular (infantil, fundamental e médio, todas as redes) de 2022 ao Censo do ano do IDEB. A EJA fica de fora porque oscila muito entre anos, e 2021 porque a educação infantil ainda estava na queda da pandemia |
| `ideb_esperado_na_uf`, `diferenca_do_esperado_na_uf` | Esperado com intercepto próprio por UF e inclinação comum (`modelo_na_uf`): compara com municípios de mesma riqueza na mesma UF. Nulo em UFs com menos de 10 municípios no recorte (o DF tem um só; a rede estadual dos anos iniciais em PE, dois) |
| `ideb_esperado`, `diferenca_do_esperado` | Esperado pela reta nacional IDEB × ln(PIB per capita) (`modelo`), como referência |
| `pares` | Até três municípios da mesma UF com população entre metade e o dobro, PIB per capita até 1,5 vez maior ou menor e IDEB pelo menos 0,5 ponto acima |

## Erros

Formato de erro:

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

Ver [ADR 007](decisoes/007-seguranca.md). Na API:

- Só `GET`; escrita apenas pelo ETL.
- Sem autenticação nem sessão; sem cookies.
- Todo parâmetro validado; 400 quando inválido.
- Limite por IP: 300 requisições por minuto por padrão
  (`API_LIMITE_REQUISICOES`).
- CORS restrito à origem do dashboard (`CORS_ALLOWED_ORIGINS`).
- Consultas só pelo ORM.
- Erros sem detalhes internos; o histórico do ETL omite a mensagem completa e
  caminhos do servidor.
- Cabeçalhos de segurança e CSP em todas as respostas. CSP própria na página
  do Swagger (permite estilos inline); arquivos servidos pelo backend, sem
  CDN.

## Desempenho

Servidor local, dados reais (~1,85 milhão de linhas):

| Endpoint | Tempo | Observação |
|---|---:|---|
| Listagens com filtros | 30 a 50 ms | `select_related` evita uma consulta por linha, e há teste para isso |
| `indicadores/resumo/` | 90 a 140 ms | |
| `indicadores/municipios/`, primeira chamada | 2,1 s | Monta a tabela, soma os alunos sem internet por escola e ajusta as regressões sobre 5.570 municípios |
| `indicadores/desigualdade/?uf=PE`, primeira chamada | 0,4 s | |
| `indicadores/municipios/`, com cache | 54 ms | |
| `municipios/contornos/?uf=PE` | 52 ms, 26 ms com cache | 85 KB |

Cache das respostas pesadas na tabela `cache_api` do PostgreSQL (criada ao
subir o container ou com `python manage.py createcachetable`), compartilhada
com o comando do ETL. A chave de cada resposta leva a versão dos dados, o id
da última execução do ETL concluída com sucesso
([`apps/ingestao/versao.py`](../backend/apps/ingestao/versao.py)): quando uma
fonte termina, nada calculado antes dela volta a ser servido. Sem isso, quem
abrisse o dashboard durante a primeira carga deixaria respostas vazias em cache
até o fim da carga, ou por 24 horas se ela fosse interrompida. O comando do ETL
também limpa o cache ao fim de cada fonte, para não acumular respostas antigas.

As respostas saem comprimidas com gzip e com ETag e `Cache-Control: no-cache`:
o navegador guarda a resposta e, ao repetir a chamada, recebe 304 sem corpo se
os dados não mudaram ([ADR 014](decisoes/014-desempenho-e-abas-do-dashboard.md)).
No recorte do Brasil:

| Endpoint | Sem compressão | Com gzip |
|---|---:|---:|
| `indicadores/municipios/` | 4,7 MB | 0,55 MB |
| `indicadores/municipios/?detalhes=false` | 3,2 MB | 0,43 MB |
| `municipios/contornos/` | 3,5 MB | 0,90 MB |

## Testes

`tests/test_api.py` em cada app: filtros, validação, formato de erro, recusa
de métodos de escrita, CORS, cabeçalhos, documentação, cálculos (ranking,
totais, PIB per capita, resumo, regressão) e ausência de consultas por linha.
Base de teste em `backend/conftest.py`.
