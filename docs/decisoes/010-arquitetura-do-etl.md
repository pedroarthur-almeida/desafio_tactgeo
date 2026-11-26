# ADR 010 – Arquitetura do ETL

**Status:** aceita · **Etapa:** 4

## Contexto

O enunciado pede um processo de ingestão que leia as bases, trate
inconsistências, duplicidades e ausências, padronize e relacione as fontes,
armazene no banco e **garanta a integridade em novas execuções**; como
diferenciais, registro de logs e automação da atualização. As fontes têm
formatos muito diferentes (APIs JSON, planilhas com cabeçalho decorativo,
CSVs de dois layouts) e problemas já mapeados em [dados.md](../dados.md).
O desenho foi revisado com base em boas práticas de pipelines de dados
(idempotência, checagens de qualidade, registros rejeitados, novas tentativas,
métricas por execução).

## Decisão

1. **Um pipeline por fonte**, todos sobre uma estrutura comum
   (`Pipeline`): `extrair → transformar → carregar`, com registro, hash,
   checagem de qualidade e transação feitos uma vez só, na base.
2. **Transformações como funções puras** (`transformacoes/`), sem banco nem
   rede, separadas da orquestração (`fontes/`).
3. **Carga idempotente por *upsert*** (`INSERT ... ON CONFLICT DO UPDATE`)
   sobre as restrições de unicidade do banco, com **remoção dentro de um
   escopo** do que a fonte deixou de publicar.
4. **Pular a carga quando a origem não mudou**, comparando o hash SHA-256 com
   o da última carga bem-sucedida.
5. **Descartar só a linha problemática, com motivo**, e salvar os descartes
   em CSV; **interromper a carga** se os descartes inesperados passarem de 5%.
6. **Carga numa transação**: ou grava tudo, ou nada.
7. **Registro de cada execução** em tabela (`ExecucaoIngestao`) e em log com
   rotação.
8. **Comando único** (`manage.py ingerir`), com as fontes sempre na ordem de
   dependência (localidades primeiro).
9. **Correção explícita de defeitos da fonte** só quando verificável (ex.:
   coluna com nome errado, confirmada pela fórmula do IDEB), sempre registrada.

## Motivos

- **Estrutura comum:** cada fonte só descreve o que tem de específico; as
  garantias (registro, transação, qualidade) não podem ser esquecidas numa
  fonte nova.
- **Funções puras:** cada problema da fonte vira um teste pequeno e rápido,
  sem depender da internet nem do banco.
- ***Upsert* + escopo:** rodar de novo produz o mesmo resultado; correções
  publicadas pela fonte são aplicadas; registros removidos pela fonte não
  ficam esquecidos no banco.
- **Hash:** evita recarregar sem necessidade, importante para a atualização
  automática (etapa 7).
- **Descarte por linha com limite:** um município inexistente não deve
  impedir a carga dos outros 5.569; mas uma mudança de formato que descarte
  boa parte das linhas deve parar tudo, em vez de gravar dados incompletos.
- **Transação:** uma falha no meio nunca deixa o banco com metade de uma carga.

## Alternativas consideradas

- **Orquestrador de pipelines (Airflow, Prefect, Dagster):** padrão em
  ambientes com muitas fontes e agendamentos, mas exige serviços e
  infraestrutura próprios. Para 7 fontes com dependência simples, um comando
  Django com ordem fixa é suficiente; o agendamento entra na etapa 7.
- **Apagar e recarregar a tabela inteira a cada execução:** simples, mas
  deixa a tabela vazia durante a carga, gera inserções desnecessárias e não
  informa o que mudou.
- **`update_or_create` linha a linha:** uma consulta por linha; inviável
  para 1,2 milhão de linhas do Censo.
- **Carga incremental por data de atualização:** as fontes publicam arquivos
  completos, sem data por registro; o hash da origem cumpre o papel de
  detectar mudanças.
- **Descartar silenciosamente ou preencher ausências com valores padrão:**
  esconde problemas e cria dados que a fonte não publicou.

## Consequências

- Uma fonte nova = um pipeline em `fontes/`, funções em `transformacoes/` e
  testes; o resto vem da estrutura comum.
- O Censo Escolar carrega cerca de 1,2 milhão de linhas em menos de 3 minutos.
- Os arquivos de descartes crescem a cada execução em
  `<DATA_DIR>/processed/descartes/` (fora do Git); a limpeza periódica fica
  para a automação.
- Mudar a escala de um indicador exige ajustar as faixas do ETL e as
  restrições do banco juntas.
