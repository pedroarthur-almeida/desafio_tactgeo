# Modelagem do banco de dados

O banco gira em torno do município: é a única unidade que aparece em todas as
fontes, e o código IBGE dele é a chave que liga tudo. As decisões por trás do
modelo estão no [ADR 009](decisoes/009-modelagem-do-banco.md).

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

Para o diagrama caber na tela, colunas parecidas aparecem agrupadas
(`matriculas_por_etapa`, por exemplo, são cinco colunas). Todas as tabelas de
dados também têm `criado_em` e `atualizado_em`. As tabelas padrão do Django
(usuários, sessões, permissões) ficaram de fora.

## Tabelas

As tabelas estão divididas entre os apps do backend
([ADR 006](decisoes/006-arquitetura-do-backend.md)):

| App | Tabelas |
|---|---|
| `territorios` | `Regiao`, `UF`, `Municipio`, `ContornoMunicipio` |
| `educacao` | `IdebMunicipal`, `IdebOficial`, `Escola`, `CensoEscola`, `ResumoCensoMunicipio` |
| `socioeconomico` | `PopulacaoMunicipio`, `PibMunicipio` |
| `ingestao` | `ExecucaoIngestao` |

### Territórios

`Regiao`, `UF` e `Municipio` seguem a hierarquia do IBGE e usam o próprio
código IBGE como chave primária. Ele já é único e estável, e é a chave que
vem nas fontes, então não faz sentido criar um id interno e manter uma tabela
de correspondência.

O contorno de cada município (GeoJSON, usado só pelo mapa) fica em
`ContornoMunicipio`, numa relação 1 para 1. Assim, as consultas de
municípios, que são muito mais frequentes, não carregam os polígonos.

### IDEB

O INEP publica o IDEB em dois níveis, em arquivos diferentes:

- `IdebMunicipal`: um resultado por município, etapa, rede e edição. Só tem
  as redes federal, estadual, municipal e pública, porque o INEP não publica a
  privada por município.
- `IdebOficial`: os valores oficiais do Brasil, das regiões e das UFs,
  ponderados pelo número de alunos e com as redes privada e total. A coluna
  `abrangencia` diz o nível da linha, e só a chave correspondente é
  preenchida.

As duas herdam campos e regras da classe abstrata `IndicadoresIdeb`, que não
tem tabela própria. Quando o INEP não divulga um resultado, o valor fica nulo
e o motivo vai para `motivo_ausencia` (participação insuficiente, não
divulgação solicitada ou extravio de provas), para o dashboard poder explicar
a ausência.

### Censo Escolar

Também em dois níveis. `Escola` guarda o cadastro (código, nome, município) e
`CensoEscola`, os dados de cada ano. A rede fica no dado anual porque uma
escola pode mudar de rede.

`ResumoCensoMunicipio` traz os totais por município, ano e rede, já com as
linhas agregadas "pública" e "total". O ETL recalcula essa tabela a cada
carga, a partir do detalhe. Os gráficos usam o resumo; o detalhe serve para
consultas pontuais.

Só entram escolas em atividade. As paralisadas e extintas não têm matrícula
nem infraestrutura na fonte.

### População e PIB

`PopulacaoMunicipio` tem um valor por município e ano, com a origem
(estimativa anual ou Censo 2022). `PibMunicipio` guarda o PIB a preços
correntes em reais; o SIDRA publica em mil reais e o ETL converte.

O PIB per capita não é armazenado: a API calcula na consulta, dividindo pelo
total de habitantes do mesmo ano. Guardar o resultado criaria um terceiro
valor que poderia divergir dos outros dois.

### Ingestão

`ExecucaoIngestao` tem uma linha por execução do ETL: fonte, situação, início
e fim, parâmetros, hash do arquivo de origem, contagens (lidas, inseridas,
atualizadas, removidas e descartadas), descartes por motivo e a mensagem de
erro, quando há.

## Integridade

As regras ficam no próprio PostgreSQL, como restrições. Assim, valem para
qualquer forma de escrita, inclusive para um bug no ETL ou um
`bulk_create`, que não passa pelas validações dos models.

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

Cada regra tem um teste que tenta gravar um dado inválido e confere que o
banco recusa (`apps/*/tests/test_models.py`). As restrições têm nomes
descritivos, como `idebmunicipal_ideb_0_a_10`, para que a mensagem de erro já
diga qual regra foi violada.

Os indicadores usam `DECIMAL`, e não ponto flutuante: 5,8 é guardado como
5,8, e uma comparação como "IDEB ≥ meta" não erra por arredondamento.

Todas as chaves estrangeiras usam `PROTECT`: não dá para apagar uma UF que
tenha municípios, nem um município que tenha indicadores.

## Desempenho

A tabela de resumo do Censo evita agregar 180 mil escolas a cada requisição:
um gráfico de um ano lê cerca de 28 mil linhas (5.570 municípios × até 6
redes).

Os índices foram pensados para as consultas do dashboard. As restrições de
unicidade começam pelo município, o que já atende à série histórica de um
município. Para rankings e mapas de um ano inteiro, há índices em
`(ano, etapa, rede)` no IDEB, `(ano, rede)` no resumo do Censo e
`(ano, dependencia)` no Censo por escola. As chaves estrangeiras são
indexadas automaticamente.

Nas consultas, `Municipio.objects.com_uf()` e os outros métodos de
`querysets.py` trazem UF e região na mesma consulta, evitando uma consulta
por linha.

## Expansão

- Uma nova edição do IDEB ou um novo ano do Censo entram como linhas, sem
  mudar a estrutura.
- Um indicador novo de uma fonte existente vira uma coluna, com migration.
- Uma fonte nova vira uma tabela no app do domínio, ligada ao município, e um
  pipeline novo no ETL. A população por faixa etária do Censo 2022, por
  exemplo, permitiria calcular taxas de atendimento escolar.
- Um nível territorial novo, como as regiões intermediárias do IBGE, entra
  como mais uma tabela na hierarquia, sem afetar os indicadores.
- Se surgirem consultas espaciais ("municípios num raio de 50 km"), os
  contornos podem sair do `JSONField` para o PostGIS sem mexer nas outras
  tabelas.
