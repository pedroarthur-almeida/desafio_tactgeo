# ADR 010: Arquitetura do ETL

## Contexto

Sete fontes com formatos diferentes: APIs JSON e GeoJSON, planilhas com
cabeçalho decorativo e formato largo, CSVs com dois layouts. A carga precisa
ser reexecutável sem duplicar dados, registrar cada execução e tolerar
problemas pontuais da fonte. Problemas conhecidos de cada fonte em
[dados.md](../dados.md).

## Decisão

1. Um pipeline por fonte, subclasse de `Pipeline`
   (`extrair → transformar → carregar`). Registro, hash, checagem de
   qualidade e transação ficam na classe base.
2. Transformações como funções puras (`transformacoes/`), sem banco nem rede.
3. Upsert sobre as restrições de unicidade, com remoção, dentro do escopo da
   carga, do que saiu da fonte. Os registros vão por `COPY` para uma tabela
   temporária e entram na tabela real num único
   `INSERT ... SELECT ... ON CONFLICT DO UPDATE`.
4. Hash SHA-256 da origem: carga pulada se igual ao da última execução bem
   sucedida.
5. Descarte por linha, com motivo, gravado em CSV. Mais de 5% de descartes
   inesperados interrompe a carga.
6. Carga em transação única.
7. Execuções registradas em `ExecucaoIngestao` e em log com rotação.
8. Comando único (`manage.py ingerir`), com ordem de dependência fixa.
9. Correção de defeitos da fonte só quando verificável, sempre registrada.

## Justificativa

- Garantias comuns (registro, transação, qualidade) não dependem de cada
  pipeline implementá-las.
- Funções puras permitem testar cada problema da fonte sem internet nem
  banco.
- Upsert com escopo torna a reexecução determinística e propaga correções e
  remoções da fonte.
- O `COPY` é o caminho que o PostgreSQL recomenda para carga em massa: o
  driver (psycopg 3) o suporta direto, e as restrições valem no `INSERT`
  final como em qualquer escrita. Gravar o Censo caiu de 121 s para 45 s na
  primeira carga e de 146 s para 55 s na recarga, com o conteúdo das 11
  tabelas idêntico, comparado por hash.
- O hash evita recargas desnecessárias na atualização automática.
- Descarte por linha não bloqueia a carga por um registro inválido; o limite
  de 5% bloqueia mudanças de formato.

## Alternativas descartadas

- Orquestrador (Airflow, Prefect, Dagster): infraestrutura própria
  desproporcional a 7 fontes com dependência linear.
- Truncar e recarregar: tabela vazia durante a carga e sem registro do que
  mudou.
- `update_or_create` por linha: uma consulta por linha, inviável para 1,2
  milhão de linhas.
- `bulk_create(update_conflicts=True)` em lotes: monta um objeto do Django
  por linha e um comando por lote; 2,7 vezes mais lento que o `COPY`.
- Carga incremental por data: as fontes publicam arquivos completos, sem data
  por registro.
- Preencher ausências com valores padrão: cria dados não publicados.

## Consequências

- Fonte nova: pipeline em `fontes/`, funções em `transformacoes/` e testes.
- Censo Escolar (~1,2 milhão de linhas): 45 s para gravar no banco, no
  container; ler e transformar os cinco anos leva 11 s
  ([etl.md](../etl.md#como-executar)).
- A gravação depende do `COPY` do PostgreSQL, que já é o único banco do
  projeto ([ADR 002](002-postgresql-com-docker.md)).
- Arquivos de descarte se acumulam em `<DATA_DIR>/processed/descartes/`.
- Mudança de escala exige ajustar ETL e restrições do banco juntos.
