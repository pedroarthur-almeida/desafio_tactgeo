# Modelagem do banco de dados

Modelo centrado no município, chave comum a todas as fontes (código IBGE).
Decisões no [ADR 009](decisoes/009-modelagem-do-banco.md).

## Diagrama

```mermaid
erDiagram
    REGIAO ||--|{ UF : "tem"
    UF ||--|{ MUNICIPIO : "tem"
    MUNICIPIO ||--o| CONTORNO_MUNICIPIO : "tem contorno"

    MUNICIPIO ||--o{ IDEB_MUNICIPAL : "tem resultados"
    REGIAO ||--o{ IDEB_OFICIAL : "tem resultado oficial"
    UF ||--o{ IDEB_OFICIAL : "tem resultado oficial"

    MUNICIPIO ||--o{ ESCOLA : "tem"
    ESCOLA ||--o{ CENSO_ESCOLA : "dados por ano"
    MUNICIPIO ||--o{ RESUMO_CENSO_MUNICIPIO : "totais por ano e rede"

    MUNICIPIO ||--o{ POPULACAO_MUNICIPIO : "população por ano"
    MUNICIPIO ||--o{ PIB_MUNICIPIO : "PIB por ano"

    REGIAO {
        smallint codigo PK "código IBGE (1 a 5)"
        varchar sigla UK
        varchar nome UK
    }
    UF {
        smallint codigo PK "código IBGE (11 a 53)"
        varchar sigla UK "2 letras maiúsculas"
        varchar nome UK
        smallint regiao_id FK
    }
    MUNICIPIO {
        int codigo PK "código IBGE (7 dígitos)"
        varchar nome
        smallint uf_id FK
    }
    CONTORNO_MUNICIPIO {
        int municipio_id PK, FK
        jsonb geometria "GeoJSON"
    }
    IDEB_MUNICIPAL {
        bigint id PK
        int municipio_id FK
        varchar etapa "AI, AF, EM"
        varchar rede "federal, estadual, municipal, pública"
        smallint ano "2005, 2007, ..., 2025"
        decimal ideb "0 a 10"
        decimal meta "até 2021"
        decimal taxa_aprovacao "0 a 100"
        decimal indicador_rendimento "0 a 1"
        decimal nota_matematica
        decimal nota_portugues
        decimal nota_media_padronizada "0 a 10"
        varchar motivo_ausencia "ND, ND*, ND***"
        boolean nota_de_avaliacao_estadual
    }
    IDEB_OFICIAL {
        bigint id PK
        varchar abrangencia "Brasil, região, UF"
        smallint regiao_id FK "só se região"
        smallint uf_id FK "só se UF"
        varchar etapa
        varchar rede "inclui privada e total"
        smallint ano
        decimal ideb "e demais indicadores do IDEB"
    }
    ESCOLA {
        int codigo PK "código INEP"
        varchar nome
        int municipio_id FK
    }
    CENSO_ESCOLA {
        bigint id PK
        int escola_id FK
        smallint ano
        smallint dependencia "1 a 4"
        smallint localizacao "1 urbana, 2 rural"
        int matriculas "nulo = sem escolarização"
        int matriculas_por_etapa "infantil, fundamental, médio, EJA, profissional"
        int docentes
        int turmas
        boolean tem_recursos "internet, biblioteca, laboratórios, quadra, água, energia, esgoto, acessibilidade, alimentação"
    }
    RESUMO_CENSO_MUNICIPIO {
        bigint id PK
        int municipio_id FK
        smallint ano
        varchar rede "inclui pública e total"
        int escolas "1 ou mais"
        int matriculas "e por etapa"
        int docentes "vínculos"
        int turmas
        int escolas_com_recurso "uma coluna por recurso; até o total de escolas"
    }
    POPULACAO_MUNICIPIO {
        bigint id PK
        int municipio_id FK
        smallint ano
        int populacao "maior que zero"
        varchar fonte "estimativa ou censo"
    }
    PIB_MUNICIPIO {
        bigint id PK
        int municipio_id FK
        smallint ano
        bigint pib "em reais"
    }
    EXECUCAO_INGESTAO {
        bigint id PK
        varchar fonte
        varchar situacao "em andamento, sucesso, sem alterações, falha"
        timestamptz iniciada_em
        timestamptz finalizada_em
        jsonb parametros
        varchar hash_arquivo "SHA-256"
        int linhas_lidas_inseridas_atualizadas_removidas_descartadas
        jsonb descartes_por_motivo
        text mensagem_erro
    }
```

Colunas do mesmo tipo aparecem agrupadas (`matriculas_por_etapa` são cinco
colunas). Todas as tabelas de dados têm `criado_em` e `atualizado_em`.
Tabelas padrão do Django omitidas.

## Tabelas

Divisão por app ([ADR 006](decisoes/006-arquitetura-do-backend.md)):

| App | Tabelas |
|---|---|
| `territorios` | `Regiao`, `UF`, `Municipio`, `ContornoMunicipio` |
| `educacao` | `IdebMunicipal`, `IdebOficial`, `Escola`, `CensoEscola`, `ResumoCensoMunicipio` |
| `socioeconomico` | `PopulacaoMunicipio`, `PibMunicipio` |
| `ingestao` | `ExecucaoIngestao` |

### Territórios

`Regiao`, `UF` e `Municipio`: hierarquia do IBGE, com o código IBGE como
chave primária.

`ContornoMunicipio`: GeoJSON de cada município, em relação 1:1, separado para
que as consultas de municípios não carreguem os polígonos.

### IDEB

- `IdebMunicipal`: município, etapa, rede e edição. Redes federal, estadual,
  municipal e pública (o INEP não publica a privada por município).
- `IdebOficial`: valores oficiais de Brasil, regiões e UFs, ponderados pelo
  número de alunos, incluindo as redes privada e total. `abrangencia` indica o
  nível; só a chave correspondente é preenchida.

Campos e regras comuns na classe abstrata `IndicadoresIdeb`. Resultado não
divulgado: valor nulo e motivo em `motivo_ausencia` (participação
insuficiente, não divulgação solicitada, extravio de provas).

### Censo Escolar

- `Escola`: cadastro (código INEP, nome, município).
- `CensoEscola`: dados anuais da escola. A rede fica aqui porque pode mudar
  de um ano para outro.
- `ResumoCensoMunicipio`: totais por município, ano e rede, incluindo as
  linhas agregadas "pública" e "total". Recalculado pelo ETL a cada carga;
  base dos gráficos.

Só escolas em atividade (paralisadas e extintas não têm matrícula nem
infraestrutura na fonte).

### População e PIB

- `PopulacaoMunicipio`: município e ano, com a origem (estimativa ou Censo
  2022).
- `PibMunicipio`: PIB a preços correntes, em reais (o SIDRA publica em mil
  reais).

PIB per capita não é armazenado; é calculado na consulta com a população do
mesmo ano.

### Ingestão

`ExecucaoIngestao`: uma linha por execução do ETL (fonte, situação, início,
fim, parâmetros, hash da origem, contagens, descartes por motivo, erro).

## Integridade

Regras implementadas como restrições do PostgreSQL; valem para qualquer
escrita, inclusive a carga em massa do ETL (`COPY`), que não passa pelas
validações dos models.

| Regra | Como |
|---|---|
| Sem duplicatas (município + etapa + rede + ano; escola + ano; município + ano, com ou sem rede) | Unicidade. É o que torna a reexecução do ETL segura |
| O Brasil não pode aparecer duas vezes no IDEB oficial | Unicidade com `NULLS NOT DISTINCT`; sem isso, o PostgreSQL considera dois nulos diferentes |
| Escalas: IDEB e meta de 0 a 10, aprovação de 0 a 100, rendimento de 0 a 1, notas não negativas | `CHECK` |
| IDEB só em anos de edição (ímpares, a partir de 2005) | `CHECK` com o resto da divisão por 2 |
| Categorias válidas (etapa, rede, abrangência, motivo da ausência, dependência, localização, fonte) | `CHECK` com a lista de valores; as `choices` do Django não chegam ao banco |
| IDEB municipal sem as redes privada e total | `CHECK` |
| IDEB oficial com só a chave da abrangência preenchida | `CHECK` |
| Códigos IBGE com o número certo de dígitos; sigla da UF com duas maiúsculas | `CHECK` |
| População e PIB positivos; contagens não negativas | `CHECK` |
| Escolas com um recurso nunca acima do total de escolas | `CHECK` |
| Execução do ETL encerrada só com data de fim, e o fim depois do início | `CHECK` |

Cada restrição tem um teste que tenta gravar um valor inválido
(`apps/*/tests/test_models.py`). Nomes descritivos
(`idebmunicipal_ideb_0_a_10`) identificam a regra na mensagem de erro.

Indicadores em `DECIMAL`, sem erro de arredondamento em comparações como
"IDEB ≥ meta".

Chaves estrangeiras com `PROTECT`.

## Desempenho

- Resumo do Censo: um gráfico de um ano lê ~28 mil linhas (5.570 municípios
  × até 6 redes) em vez de agregar 180 mil escolas.
- Índices de unicidade começando pelo município: séries históricas por
  município.
- Índices para rankings e mapas de um ano: `(ano, etapa, rede)` no IDEB,
  `(ano, rede)` no resumo do Censo, `(ano, dependencia)` no Censo por escola.
- `querysets.py` (`Municipio.objects.com_uf()` etc.) traz UF e região na
  mesma consulta, sem consulta por linha.

## Expansão

- Nova edição do IDEB ou ano do Censo: novas linhas, sem mudança de
  estrutura.
- Novo indicador de fonte existente: nova coluna, com migration.
- Nova fonte: tabela no app do domínio ligada ao município e pipeline no ETL
  (ex.: população por faixa etária do Censo 2022, para taxas de atendimento).
- Novo nível territorial (regiões intermediárias do IBGE): tabela na
  hierarquia, sem afetar os indicadores.
- Consultas espaciais: contornos migráveis de `JSONField` para PostGIS sem
  alterar as demais tabelas.
