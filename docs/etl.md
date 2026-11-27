# ETL

Como os dados saem das fontes públicas e chegam ao banco. As decisões de
arquitetura estão no [ADR 010](decisoes/010-arquitetura-do-etl.md) e os
problemas de cada fonte, em [dados.md](dados.md#problemas-encontrados-e-tratamento).

## Como executar

Com o banco no ar e as migrations aplicadas, a partir de `backend/`:

```bash
python manage.py ingerir --todas
```

| Opção | Efeito |
|---|---|
| `--todas` | Todas as fontes, na ordem de dependência (localidades primeiro) |
| `FONTE [FONTE ...]` | Só as fontes informadas, por exemplo `IBGE_PIB INEP_IDEB_MUNICIPIOS`; a ordem de dependência é respeitada |
| `--anos 2024 2025` | Só esses anos do Censo Escolar |
| `--forcar` | Recarrega mesmo que a origem não tenha mudado |
| `--atualizar-arquivos` | Baixa de novo os arquivos do INEP em vez de reaproveitar os que já estão em disco |

Fontes disponíveis: `IBGE_LOCALIDADES`, `IBGE_MALHAS`, `IBGE_POPULACAO`,
`IBGE_PIB`, `INEP_IDEB_MUNICIPIOS`, `INEP_IDEB_OFICIAL` e
`INEP_CENSO_ESCOLAR`.

A primeira carga baixa cerca de 750 MB para `<DATA_DIR>/raw/`. Com os
arquivos já em disco, a carga completa leva uns 7 minutos, a maior parte
consultando a API do SIDRA e processando o Censo Escolar.

## Estrutura

```
backend/apps/ingestao/
├── catalogo.py          # endereços, edições e anos de cada fonte
├── download.py          # download com novas tentativas e HTTPS verificado
├── transformacoes/      # funções puras, sem banco nem rede
│   ├── comum.py         #   números do INEP, marcadores de ausência
│   ├── ibge.py          #   localidades, SIDRA e malhas
│   ├── ideb.py          #   planilhas do IDEB
│   └── censo.py         #   microdados do Censo (dois layouts) e resumo
├── fontes/              # um pipeline por fonte
│   ├── base.py          #   validações comuns (integridade referencial, duplicatas)
│   ├── ibge.py
│   ├── inep_ideb.py
│   └── inep_censo.py
├── carga.py             # upsert e remoção do que saiu da fonte
├── pipeline.py          # fluxo comum: registro, hash, qualidade, transação
├── models.py            # ExecucaoIngestao
└── management/commands/ingerir.py
```

Quando o INEP publicar uma edição nova do IDEB ou um ano novo do Censo, a
mudança fica no `catalogo.py`.

Para incluir uma fonte nova: escreva as funções de transformação em
`transformacoes/`, crie uma subclasse de `Pipeline` em `fontes/` com
`extrair`, `transformar` e `carregar`, registre-a em `PIPELINES`
(`fontes/__init__.py`, na ordem de dependência) e acrescente o nome em
`Fonte` (`models.py`), com uma migration, já que a lista de fontes também é
uma restrição do banco.
Registro da execução, hash, limite de qualidade e transação vêm da classe
base.

## Fluxo de uma execução

```
 extrair ──► hash da origem ──► igual à última carga? ──sim──► "Sem alterações" (fim)
                                          │ não
                                          ▼
                transformar (ler, limpar, padronizar, validar, separar descartes)
                                          │
                                          ▼
                        salvar descartes em CSV (com o motivo)
                                          │
                                          ▼
          descartes inesperados > 5% das linhas? ──sim──► falha, nada é gravado
                                          │ não
                                          ▼
                     carregar numa transação (tudo ou nada)
                                          │
                                          ▼
                    registrar contagens e situação em ExecucaoIngestao
```

Um erro em qualquer passo marca a execução como falha, guarda a mensagem com
o rastro do erro e desfaz a transação. O banco nunca fica com metade de uma
carga.

## Fontes e pipelines

| Fonte | Extração | O que a transformação faz | Tabelas |
|---|---|---|---|
| `IBGE_LOCALIDADES` | API (JSON) | Obtém UF e região pelo caminho `regiao-imediata`, porque municípios novos vêm sem microrregião | `Regiao`, `UF`, `Municipio` |
| `IBGE_MALHAS` | API (GeoJSON) | Separa código e polígono de cada município | `ContornoMunicipio` |
| `IBGE_POPULACAO` | API SIDRA, um ano por consulta | Junta estimativas e Censo 2022; `...` vira ausente; não interpola | `PopulacaoMunicipio` |
| `IBGE_PIB` | API SIDRA, um ano por consulta | Converte de mil reais para reais | `PibMunicipio` |
| `INEP_IDEB_MUNICIPIOS` | 3 arquivos .zip (.xlsx) | Ignora cabeçalho e rodapé, passa do formato largo para o longo, trata vírgula decimal, asterisco e marcadores `ND` | `IdebMunicipal` |
| `INEP_IDEB_OFICIAL` | 2 arquivos .zip (.xlsx, 3 abas cada) | Identifica a UF pelo nome, inclusive abreviado; limpa os rótulos de rede; corrige a coluna com nome errado (abaixo) | `IdebOficial` |
| `INEP_CENSO_ESCOLAR` | 5 arquivos .zip (.csv) | Lê os dois layouts com a mesma saída, filtra escolas em atividade, inverte os indicadores "inexistente" e calcula o resumo por município e rede | `Escola`, `CensoEscola`, `ResumoCensoMunicipio` |

### Coluna com nome errado na planilha do INEP

Na planilha oficial do IDEB 2025 por UF, na aba dos anos iniciais, o
rendimento de 2025 foi publicado com o nome `VL_INDICADOR_REND_2023`,
repetindo o de 2023. Com o nome repetido, o pandas devolve uma tabela em vez
de uma coluna, e a primeira carga falhou com
`'DataFrame' object has no attribute 'str'`.

A fórmula do IDEB (nota média × rendimento) confirma qual é qual: com a
segunda coluna, o IDEB de 2025 fecha em todas as linhas; com a primeira, em
menos da metade. A leitura agora renomeia colunas repetidas pelo ano do bloco
em que estão e registra cada correção no log e na execução
(`parametros.correcoes_na_origem`). Se não conseguir resolver a repetição, a
leitura falha, em vez de seguir com um valor errado.

## Validações e descartes

Linha que não pode ser gravada é descartada com um motivo. A contagem por
motivo vai para `ExecucaoIngestao.descartes_por_motivo`, e as linhas, para
`<DATA_DIR>/processed/descartes/<fonte>_<execução>.csv`.

| Validação | Motivo | Fontes |
|---|---|---|
| Município existe no IBGE | `municipio_inexistente` | todas, menos localidades |
| Chave única dentro do lote | `chave_duplicada_na_fonte` | todas |
| Valor dentro da escala (IDEB 0–10, aprovação 0–100...) | `valor_fora_da_escala` | IDEB |
| IDEB = nota média × rendimento, com tolerância de 0,1 | `ideb_diferente_de_nota_media_vezes_rendimento` | IDEB |
| Rede reconhecida | `rede_desconhecida` | IDEB |
| Sem redes privada e total por município | `rede_nao_publicada_por_municipio` | IDEB municipal |
| Localidade identificada pelo nome | `localidade_nao_identificada` | IDEB oficial |
| Valor publicado (`...` no SIDRA) | `valor_indisponivel_na_fonte` | população, PIB |
| PIB maior que zero | `pib_nao_positivo` | PIB |
| Escola em atividade | `escola_nao_esta_em_atividade` | Censo |
| Infraestrutura informada | `infraestrutura_nao_informada` | Censo |
| Códigos de rede e localização válidos | `dependencia_ou_localizacao_invalida` | Censo |
| Quantidades não negativas | `quantidade_negativa` | Censo |

Se mais de 5% das linhas lidas forem descartadas por motivos inesperados, a
execução falha antes de gravar. Isso normalmente significa que a fonte mudou
de formato, e carregar o resto deixaria os dados incompletos sem ninguém
perceber. Os descartes que são filtros previstos (escolas paralisadas, `...`
do SIDRA) não contam para o limite.

As mesmas regras existem como restrições no banco
([modelagem.md](modelagem.md#integridade)). No ETL, elas permitem descartar
só a linha com problema e registrar o motivo; no banco, são a garantia final.

## Idempotência

A carga ([`carga.py`](../backend/apps/ingestao/carga.py)) faz
`INSERT ... ON CONFLICT DO UPDATE` sobre as restrições de unicidade. Registro
novo é inserido; registro existente é atualizado; registro que saiu da fonte é
removido, mas só dentro do escopo da carga. No Censo, por exemplo, o escopo é
o ano carregado, e os outros anos não são tocados.

Antes disso, o hash SHA-256 da origem é comparado com o da última carga bem
sucedida da mesma fonte. Se for igual, a execução termina como "Sem
alterações". Rodando de novo sobre os dados reais:

| Execução | Resultado |
|---|---|
| Localidades, segunda vez | Sem alterações, em 0,3 s |
| Localidades com `--forcar` | 0 inseridas, 5.603 atualizadas |
| IDEB municipal com `--forcar` | 0 inseridas, 356.106 atualizadas |
| Censo 2025 de novo | 0 inseridas, 387.169 atualizadas, 0 removidas |

## Execuções e logs

Cada execução vira uma linha em `ExecucaoIngestao`, visível no admin e em
`/api/v1/ingestao/execucoes/`: fonte, situação, início, fim, hash da origem,
contagens, descartes por motivo, correções feitas na origem, caminho do
arquivo de descartes e, se falhou, a mensagem com o rastro do erro.

O log vai para o console e para `<LOG_DIR>/ingestao.log` (por padrão,
`logs/` na raiz), com rotação de 5 arquivos de até 5 MB:

```
[INFO] apps.ingestao.download: Baixando https://download.inep.gov.br/...
[WARNING] apps.ingestao.pipeline: [INEP_IDEB_OFICIAL] Correção na origem: ideb_regioes_ufs_2025.zip [UF e Regiões (AI)]: coluna 78: VL_INDICADOR_REND_2023 -> VL_INDICADOR_REND_2025
[INFO] apps.ingestao.pipeline: [INEP_IDEB_OFICIAL] Sucesso em 2.3s | lidas=366 inseridas=4021 atualizadas=0 removidas=0 descartadas=0
```

Depois de uma carga com sucesso, o comando limpa o cache da API, para ela
não servir dados antigos.

## Resultado da carga

Primeira carga completa, em 26/11/2026:

| Fonte | Lidas | Gravadas | Descartadas | Tempo |
|---|---:|---:|---:|---:|
| IBGE, Localidades | 5.571 | 5.603 (5 regiões, 27 UFs, 5.571 municípios) | 0 | 0,9 s |
| IBGE, Malhas | 5.570 | 5.570 | 0 | 1,8 s |
| IBGE, População | 128.132 | 128.049 | 83 | 112 s |
| IBGE, PIB | 122.540 | 122.465 | 75 | 79 s |
| INEP, IDEB municipal | 40.682 linhas de planilha | 356.106 (formato longo) | 0 | 80 s |
| INEP, IDEB oficial | 366 linhas de planilha | 4.021 | 0 | 2,3 s |
| INEP, Censo Escolar | 1.093.151 | 1.227.030 (escolas, dados anuais e resumo) | 191.186 | 163 s |

As matrículas carregadas são iguais às divulgadas pelo INEP nos cinco anos, e
o total de escolas de 2025 (178.766) é o oficial.

Sobre os descartes:

- `escola_nao_esta_em_atividade` (186.927): escolas paralisadas ou extintas.
- `infraestrutura_nao_informada` (4.259): todas de 2022, sem nenhuma
  matrícula e com a infraestrutura em branco na fonte. São escolas só de
  atividade complementar e não afetam nenhum total.
- `valor_indisponivel_na_fonte` (157): municípios que ainda não existiam no
  ano.
- `pib_nao_positivo` (1): Guamaré (RN), 2012, com PIB oficial de −R$ 19
  milhões. O valor é o publicado pelo IBGE (o município depende muito da
  indústria do petróleo, e um valor adicionado negativo pode deixar o PIB
  negativo), mas um PIB per capita negativo distorceria as comparações, e
  2012 está fora do período que o dashboard usa.

## Testes

Os testes ficam em `backend/apps/ingestao/tests/` e não acessam a internet:

| Arquivo | O que cobre |
|---|---|
| `test_transformacoes_comum.py` | Leitura de `"200,40"`, `"195,00*"`, `"-"`, `"ND"`, `"ND*"`, `"ND***"`; decimais; nulos |
| `test_transformacoes_ideb.py` | Planilha em miniatura com cabeçalho e rodapé; formato longo; coluna repetida; fórmula do IDEB; nomes abreviados de UF |
| `test_transformacoes_censo.py` | Os dois layouts do Censo com a mesma saída; nulo que não vira zero; critério oficial de escolas no resumo |
| `test_transformacoes_ibge.py` | Município sem microrregião; cabeçalho do SIDRA; `...` |
| `test_carga.py` | Reexecução sem duplicar; atualização de valor corrigido; remoção só dentro do escopo |
| `test_pipeline.py` | Registro da execução; pulo quando nada mudou; `--forcar`; falha sem gravar nada; limite de qualidade |
| `test_comando.py` | Ordem das fontes; validação dos argumentos |
