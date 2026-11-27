# 010. Arquitetura do ETL

Aceita em 26/11/2026.

## Contexto

O enunciado pede uma ingestão que leia as bases, trate inconsistências,
duplicidades e ausências, padronize e relacione as fontes, grave no banco e
mantenha a integridade quando rodar de novo. Logs e atualização automática
são diferenciais. As fontes têm formatos muito diferentes (APIs JSON,
planilhas com cabeçalho decorativo, CSVs de dois layouts), com os problemas
levantados em [dados.md](../dados.md).

## Decisão

1. Um pipeline por fonte, todos sobre a classe `Pipeline`:
   `extrair → transformar → carregar`. Registro, hash, checagem de qualidade e
   transação ficam na classe base.
2. Transformações como funções puras (`transformacoes/`), sem banco nem rede,
   separadas da orquestração (`fontes/`).
3. Carga idempotente por upsert (`INSERT ... ON CONFLICT DO UPDATE`) sobre as
   restrições de unicidade, removendo, dentro do escopo da carga, o que a
   fonte deixou de publicar.
4. A carga é pulada quando a origem não mudou, comparando o hash SHA-256 com o
   da última carga bem sucedida.
5. Só a linha com problema é descartada, com o motivo, e os descartes vão para
   um CSV. Se os descartes inesperados passarem de 5%, a carga é interrompida.
6. A carga roda numa transação: grava tudo ou nada.
7. Cada execução é registrada numa tabela (`ExecucaoIngestao`) e num log com
   rotação.
8. Um comando só (`manage.py ingerir`), sempre na ordem de dependência, com as
   localidades primeiro.
9. Defeitos da fonte só são corrigidos quando dá para verificar a correção
   (como a coluna com nome errado, confirmada pela fórmula do IDEB), e cada
   correção é registrada.

## Por quê

Com a estrutura comum, cada fonte descreve só o que tem de específico, e as
garantias (registro, transação, qualidade) não podem ser esquecidas numa
fonte nova. As funções puras deixam cada problema da fonte virar um teste
pequeno, sem internet nem banco.

O upsert com escopo faz rodar de novo produzir o mesmo resultado: correções
publicadas pela fonte são aplicadas e registros que ela removeu não ficam
esquecidos no banco. O hash evita recargas desnecessárias, o que importa para
a atualização automática.

Um município inexistente não deve impedir a carga dos outros 5.569; já uma
mudança de formato que descarte boa parte das linhas deve parar tudo, em vez
de gravar dados incompletos. E a transação garante que uma falha no meio não
deixe metade de uma carga no banco.

## Alternativas

- Orquestrador (Airflow, Prefect, Dagster): faz sentido com muitas fontes e
  agendamentos, mas exige serviços próprios. Para 7 fontes com dependência
  simples, um comando Django com ordem fixa basta, e o agendamento pode ficar
  fora dele.
- Apagar e recarregar a tabela inteira: simples, mas deixa a tabela vazia
  durante a carga e não informa o que mudou.
- `update_or_create` linha a linha: uma consulta por linha, inviável para 1,2
  milhão de linhas do Censo.
- Carga incremental por data de atualização: as fontes publicam arquivos
  completos, sem data por registro; o hash da origem faz esse papel.
- Descartar em silêncio ou preencher ausências com valores padrão: esconde
  problemas e cria dados que a fonte não publicou.

## Consequências

Uma fonte nova é um pipeline em `fontes/`, funções em `transformacoes/` e
testes; o resto vem da classe base. O Censo Escolar carrega cerca de 1,2
milhão de linhas em menos de 3 minutos. Os arquivos de descartes se acumulam
em `<DATA_DIR>/processed/descartes/` (fora do Git), e a limpeza deles fica
com a automação. Mudar a escala de um indicador exige ajustar as faixas do
ETL e as restrições do banco juntas.
