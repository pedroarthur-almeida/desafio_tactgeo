# Modelagem do banco de dados

Este documento apresenta o diagrama do banco, explica cada entidade e mostra
como a modelagem atende aos quatro requisitos do enunciado (seção 3.2):
organização, integridade, eficiência e expansão. As decisões estão
justificadas no [ADR 009](decisoes/009-modelagem-do-banco.md).

## Sumário

- [Diagrama](#diagrama)
- [Visão geral](#visão-geral)
- [Entidades](#entidades)
- [Como a modelagem atende ao enunciado](#como-a-modelagem-atende-ao-enunciado)
- [Convenções](#convenções)

---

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

Para simplificar o diagrama, colunas do mesmo tipo aparecem agrupadas (por
exemplo, `matriculas_por_etapa` representa cinco colunas). Todas as tabelas de
dados também têm `criado_em` e `atualizado_em`. As tabelas de usuário, sessão
e permissões, que são padrão do Django, foram omitidas.

## Visão geral

O banco é organizado em quatro grupos, correspondentes aos apps do backend
([ADR 006](decisoes/006-arquitetura-do-backend.md)):

| Grupo (app) | Tabelas | Papel |
|---|---|---|
| Territórios | `Regiao`, `UF`, `Municipio`, `ContornoMunicipio` | Referência: toda informação pertence a um território |
| Educação | `IdebMunicipal`, `IdebOficial`, `Escola`, `CensoEscola`, `ResumoCensoMunicipio` | Indicadores do INEP |
| Socioeconômico | `PopulacaoMunicipio`, `PibMunicipio` | Indicadores do IBGE |
| Ingestão | `ExecucaoIngestao` | Histórico das execuções do ETL |

O **município** é o centro do modelo: é a unidade comum a todas as fontes, e a
sua chave é o **código IBGE**.

## Entidades

### Territórios

- **`Regiao`, `UF`, `Municipio`**: a hierarquia oficial do IBGE. A chave
  primária é o próprio código IBGE, e não um número interno, porque ele já é
  único, estável e é a chave de ligação entre as fontes.
- **`ContornoMunicipio`**: o polígono de cada município, em GeoJSON, usado
  pelo mapa. Fica numa tabela separada (relação 1 para 1) para que as
  consultas de municípios, muito mais frequentes, não carreguem os polígonos.

### IDEB

O mesmo conjunto de indicadores existe em dois níveis, que são publicados em
arquivos diferentes e têm granularidades diferentes:

- **`IdebMunicipal`**: um resultado por município, etapa, rede e edição.
  Redes: federal, estadual, municipal e pública (o INEP não publica a rede
  privada por município).
- **`IdebOficial`**: os valores oficiais do Brasil, das regiões e das UFs,
  ponderados pelo número de alunos. Incluem as redes privada e total. A
  coluna `abrangencia` diz se a linha é do Brasil, de uma região ou de uma UF,
  e só a chave correspondente é preenchida.

As duas tabelas herdam os mesmos campos e regras de uma **base abstrata**
(`IndicadoresIdeb`), sem tabela própria. Assim, as regras de validação são
escritas uma vez só.

Quando o INEP não divulga um resultado, o valor fica **nulo** e o motivo vai
para `motivo_ausencia` (participação insuficiente, não divulgação solicitada
ou extravio de provas), para que o dashboard explique a ausência.

### Censo Escolar

Também em dois níveis:

- **`Escola`** + **`CensoEscola`**: o detalhe. `Escola` guarda o cadastro
  (código, nome, município) e `CensoEscola`, os dados de cada ano (rede,
  localização, matrículas, docentes, turmas e infraestrutura). A rede fica no
  dado anual porque uma escola pode mudar de rede.
- **`ResumoCensoMunicipio`**: os totais por município, ano e rede, calculados
  pelo ETL a partir do detalhe. Incluem as linhas agregadas "pública" e
  "total". É dessa tabela que saem os gráficos do dashboard; o detalhe serve
  para consultas pontuais e para recalcular o resumo.

Só são armazenadas escolas **em atividade**. As paralisadas e extintas não
têm dados de matrícula (ver [dados.md](dados.md#censo-escolar)).

### Socioeconômico

- **`PopulacaoMunicipio`**: um valor por município e ano, com a `fonte`
  (estimativa anual ou Censo 2022).
- **`PibMunicipio`**: PIB a preços correntes, em reais (o SIDRA publica em mil
  reais; o ETL converte).

O **PIB per capita não é armazenado**: é calculado na consulta, dividindo o
PIB pela população do mesmo ano. Guardá-lo criaria um terceiro valor que
poderia ficar inconsistente com os dois de origem.

### Ingestão

- **`ExecucaoIngestao`**: uma linha por execução do ETL, com fonte, situação,
  início e fim, parâmetros, hash do arquivo de origem, contagens (lidas,
  inseridas, atualizadas, removidas, descartadas), os motivos dos descartes e a mensagem
  de erro, se houver.

## Como a modelagem atende ao enunciado

### Organização das entidades e relacionamentos

- Hierarquia territorial normalizada (região → UF → município); os
  indicadores apontam para o município e herdam o resto da hierarquia por ela.
- Um app por domínio, com dependências numa só direção (ver
  [ADR 006](decisoes/006-arquitetura-do-backend.md)).
- Chaves estrangeiras com `PROTECT`: não é possível apagar uma UF que tenha
  municípios, nem um município que tenha indicadores.

### Integridade e consistência

As regras ficam **no próprio banco**, como restrições do PostgreSQL. Assim,
valem para qualquer forma de escrita, inclusive um erro no ETL.

| Regra | Onde |
|---|---|
| Nenhuma duplicata: município + etapa + rede + ano; escola + ano; município + ano (+ rede) | Restrições de unicidade em todas as tabelas de dados; é o que torna a reexecução do ETL segura |
| Brasil não pode aparecer duas vezes no IDEB oficial | Unicidade com `NULLS NOT DISTINCT` (sem isso, o PostgreSQL considera dois nulos diferentes) |
| Escalas válidas: IDEB e meta 0–10, aprovação 0–100%, rendimento 0–1, notas ≥ 0 | Restrições de verificação (`CHECK`) |
| Só anos de edição do IDEB: ímpares a partir de 2005 | `CHECK` com resto da divisão por 2 |
| Categorias válidas: etapa, rede, abrangência, motivo da ausência, dependência, localização, fonte | `CHECK` com a lista de valores (as opções do Django não chegam ao banco sozinhas) |
| IDEB municipal sem as redes privada e total | `CHECK` |
| IDEB oficial: só a chave da abrangência informada é preenchida | `CHECK` |
| Códigos IBGE com o número certo de dígitos; sigla da UF com duas maiúsculas | `CHECK` |
| População e PIB maiores que zero; contagens não negativas | `CHECK` |
| Escolas com um recurso ≤ total de escolas; resumo só com ao menos uma escola | `CHECK` |
| Execução do ETL: encerrada só com data de fim, e o fim depois do início | `CHECK` |

Cada regra tem um teste automatizado que tenta gravar um dado inválido e
confirma que o banco o recusa (`apps/*/tests/test_models.py`).

**Valores decimais exatos:** os indicadores usam `DECIMAL`, e não ponto
flutuante, para que 5,8 seja guardado como 5,8 e não como 5,7999999.

### Eficiência na recuperação e agregação

- **Tabela de resumo** (`ResumoCensoMunicipio`): um gráfico de um ano consulta
  cerca de 28 mil linhas pré-agregadas (5.570 municípios × até 6 redes), em vez
  de agregar 180 mil escolas a cada requisição (900 mil nos cinco anos).
- **Índices** pensados para as consultas do dashboard:
  - unicidades compostas que começam pelo município (série histórica de um
    município);
  - `(ano, etapa, rede)` no IDEB e `(ano, rede)` no resumo do Censo
    (rankings e mapas de todos os municípios de um ano);
  - `(ano, dependencia)` no Censo por escola;
  - chaves estrangeiras indexadas automaticamente.
- **Polígonos em tabela separada**, carregados só pelo mapa.
- **Consultas reutilizáveis** (`querysets.py`), como `Municipio.objects.com_uf()`,
  que traz UF e região na mesma consulta e evita uma consulta por linha.

### Possibilidade de expansão

- **Novo ano ou nova edição:** entram como novas linhas, sem mudar a estrutura.
- **Novo indicador de uma fonte existente:** uma coluna nova, com migration.
- **Nova fonte:** uma tabela nova no app do domínio, apontando para o município,
  e um módulo novo no ETL. Exemplo previsto: população por faixa etária do
  Censo 2022 (taxas de atendimento escolar).
- **Novo nível territorial** (por exemplo, regiões intermediárias do IBGE):
  uma tabela nova na hierarquia, sem afetar os indicadores.
- **Consultas espaciais:** se forem necessárias (por exemplo, "municípios num
  raio de 50 km"), os contornos podem migrar de `JSONField` para PostGIS sem
  mudar as demais tabelas.

## Convenções

- Nomes de tabelas, colunas e restrições em português, como o restante do
  código.
- Restrições com nomes descritivos (ex.: `idebmunicipal_ideb_0_a_10`): quando
  uma gravação é recusada, o erro já diz qual regra foi violada.
- Todas as tabelas de dados registram `criado_em` e `atualizado_em`.
