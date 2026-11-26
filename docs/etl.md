# ETL: extração, transformação e carga

Este documento explica como os dados saem das fontes públicas e chegam ao
banco: a estrutura do processo, cada validação, como executar e os
resultados da carga real. As decisões estão no
[ADR 010](decisoes/010-arquitetura-do-etl.md); os problemas de cada fonte,
em [dados.md](dados.md#problemas-encontrados-e-tratamento).

## Sumário

- [Como executar](#como-executar)
- [Estrutura](#estrutura)
- [Fluxo de uma execução](#fluxo-de-uma-execução)
- [Fontes e pipelines](#fontes-e-pipelines)
- [Validações e descartes](#validações-e-descartes)
- [Idempotência](#idempotência)
- [Registro das execuções e logs](#registro-das-execuções-e-logs)
- [Resultado da carga](#resultado-da-carga)
- [Testes](#testes)

---

## Como executar

A partir de `backend/`, com o banco no ar e as migrations aplicadas:

```bash
python manage.py ingerir --todas
```

| Opção | Efeito |
|---|---|
| `--todas` | Todas as fontes, na ordem certa (localidades primeiro) |
| `FONTE [FONTE ...]` | Só as fontes informadas (ex.: `IBGE_PIB INEP_IDEB_MUNICIPIOS`); a ordem certa é respeitada |
| `--anos 2024 2025` | Só estes anos do Censo Escolar |
| `--forcar` | Recarrega mesmo que a origem não tenha mudado |
| `--atualizar-arquivos` | Baixa de novo os arquivos do INEP em vez de reaproveitar os já baixados |

Fontes: `IBGE_LOCALIDADES`, `IBGE_MALHAS`, `IBGE_POPULACAO`, `IBGE_PIB`,
`INEP_IDEB_MUNICIPIOS`, `INEP_IDEB_OFICIAL`, `INEP_CENSO_ESCOLAR`.

A primeira carga completa baixa cerca de 750 MB. Com os arquivos já baixados,
leva cerca de 7 minutos (a maior parte é a API do SIDRA e o Censo Escolar). Os arquivos baixados
ficam em `<DATA_DIR>/raw/` e são reaproveitados nas execuções seguintes.

## Estrutura

```
backend/apps/ingestao/
├── catalogo.py          # endereços, edições e anos de cada fonte (único lugar a mudar)
├── download.py          # extração: download com novas tentativas e HTTPS verificado
├── transformacoes/      # funções puras: limpam e padronizam, sem banco nem rede
│   ├── comum.py         #   números do INEP, marcadores de ausência, decimais
│   ├── ibge.py          #   localidades, SIDRA e malhas
│   ├── ideb.py          #   planilhas do IDEB (formato largo, rodapés, colunas)
│   └── censo.py         #   microdados do Censo (dois layouts) e resumo
├── fontes/              # um pipeline por fonte: junta extração, transformação e carga
│   ├── base.py          #   validações comuns (integridade referencial, duplicatas)
│   ├── ibge.py
│   ├── inep_ideb.py
│   └── inep_censo.py
├── carga.py             # carga idempotente (upsert + remoção do que saiu da fonte)
├── pipeline.py          # fluxo comum: registro, hash, qualidade, transação
├── models.py            # ExecucaoIngestao: histórico das execuções
└── management/commands/ingerir.py
```

A separação permite testar cada parte isoladamente: as transformações com
DataFrames pequenos, a carga com o banco de testes e o fluxo com um pipeline
de exemplo, sem acessar a internet.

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
          descartes inesperados > 5% das linhas? ──sim──► FALHA, nada é gravado
                                          │ não
                                          ▼
                     carregar dentro de uma transação (tudo ou nada)
                                          │
                                          ▼
                    registrar contagens e situação em ExecucaoIngestao
```

Qualquer erro em qualquer passo marca a execução como **Falha**, guarda a
mensagem e o rastro do erro, e desfaz a transação: o banco nunca fica com uma
carga pela metade.

## Fontes e pipelines

| Fonte | Extração | Principais transformações | Destino |
|---|---|---|---|
| `IBGE_LOCALIDADES` | API (JSON) | UF e região pelo caminho `regiao-imediata` (municípios novos não têm microrregião) | `Regiao`, `UF`, `Municipio` |
| `IBGE_MALHAS` | API (GeoJSON) | Código e polígono de cada município | `ContornoMunicipio` |
| `IBGE_POPULACAO` | API SIDRA, um período por consulta | Estimativas + Censo 2022; `...` → ausente; sem interpolação | `PopulacaoMunicipio` |
| `IBGE_PIB` | API SIDRA, um período por consulta | Mil reais → reais | `PibMunicipio` |
| `INEP_IDEB_MUNICIPIOS` | 3 arquivos .zip (.xlsx) | Cabeçalho e rodapés ignorados; formato largo → longo; vírgula decimal, asterisco e marcadores `ND` | `IdebMunicipal` |
| `INEP_IDEB_OFICIAL` | 2 arquivos .zip (.xlsx, 3 abas cada) | Localidade pelo nome (inclusive abreviado) → código IBGE; rótulos de rede sem chamadas de rodapé; **correção de coluna com nome errado** | `IdebOficial` |
| `INEP_CENSO_ESCOLAR` | 5 arquivos .zip (CSV) | Dois layouts com a mesma saída; só escolas em atividade; indicadores "inexistente" invertidos; resumo por município e rede | `Escola`, `CensoEscola`, `ResumoCensoMunicipio` |

### Correção de coluna com nome errado na fonte

Na planilha oficial do IDEB 2025 (aba dos anos iniciais por UF), o
**rendimento de 2025** foi publicado com o nome `VL_INDICADOR_REND_2023`,
repetindo o de 2023. A primeira carga falhou com uma mensagem clara
(`'DataFrame' object has no attribute 'str'`: uma coluna repetida devolve
uma tabela, e não uma coluna), registrada em `ExecucaoIngestao`.

Antes de corrigir, a hipótese foi verificada com a fórmula do IDEB
(IDEB = nota média × rendimento): a segunda coluna fecha o IDEB de 2025 em
100% das linhas e o de 2023 em só 49%. A leitura passou a corrigir nomes
repetidos com o ano do bloco de colunas em que estão; cada correção é
registrada no log e na execução (`parametros.correcoes_na_origem`). Se uma
repetição não puder ser corrigida, a leitura falha em vez de usar um valor
errado.

## Validações e descartes

Toda linha que não pode ser gravada é **descartada com um motivo**, contada
em `ExecucaoIngestao.descartes_por_motivo` e salva em
`<DATA_DIR>/processed/descartes/<fonte>_<execução>.csv`, para análise.

| Validação | Motivo do descarte | Fontes |
|---|---|---|
| Município existe no IBGE (integridade referencial) | `municipio_inexistente` | todas, menos localidades |
| Chave única no lote (ex.: município + etapa + rede + ano) | `chave_duplicada_na_fonte` | todas |
| Valor dentro da escala (IDEB 0–10, aprovação 0–100, ...) | `valor_fora_da_escala` | IDEB |
| **IDEB = nota média × rendimento** (tolerância 0,1) | `ideb_diferente_de_nota_media_vezes_rendimento` | IDEB |
| Rede reconhecida | `rede_desconhecida` | IDEB |
| Redes privada/total não existem por município | `rede_nao_publicada_por_municipio` | IDEB municipal |
| Localidade identificada pelo nome | `localidade_nao_identificada` | IDEB oficial |
| Valor publicado (`...` no SIDRA) | `valor_indisponivel_na_fonte` | população, PIB |
| PIB maior que zero | `pib_nao_positivo` | PIB |
| Escola em atividade | `escola_nao_esta_em_atividade` | Censo |
| Infraestrutura informada | `infraestrutura_nao_informada` | Censo |
| Códigos de rede e localização válidos | `dependencia_ou_localizacao_invalida` | Censo |
| Quantidades não negativas | `quantidade_negativa` | Censo |

**Limite de qualidade.** Se mais de 5% das linhas lidas forem descartadas por
motivos **inesperados**, a execução falha antes de gravar: provavelmente a
fonte mudou de formato, e carregar o resto deixaria os dados incompletos sem
que ninguém percebesse. Motivos que são filtros do próprio desenho (escolas
paralisadas, `...` do SIDRA) não contam para o limite.

As mesmas regras também existem como restrições no banco
([modelagem.md](modelagem.md#integridade-e-consistência)). A validação no ETL
permite descartar só a linha problemática e explicar o motivo; a restrição no
banco é a garantia final.

## Idempotência

A carga ([`carga.py`](../backend/apps/ingestao/carga.py)) usa
`INSERT ... ON CONFLICT DO UPDATE` sobre as restrições de unicidade:

- registro novo → inserido;
- registro existente (mesma chave) → atualizado;
- registro que **saiu da fonte** → removido, dentro do escopo da carga
  (ex.: no Censo, o escopo é o ano carregado; registros de outros anos não
  são tocados).

Além disso, o hash SHA-256 da origem é comparado com o da última carga
bem-sucedida da mesma fonte: se for igual, a carga é pulada ("Sem
alterações"). Com os dados reais:

| Situação | Resultado |
|---|---|
| Localidades, segunda execução | Sem alterações (0,3 s) |
| Localidades com `--forcar` | 0 inseridas, 5.603 atualizadas |
| IDEB municipal com `--forcar` | 0 inseridas, 356.106 atualizadas |
| Censo 2025 de novo | 0 inseridas, 387.169 atualizadas, 0 removidas |
| `--todas` sem mudanças nas fontes | Todas as fontes "Sem alterações" (exceto a que mudou de parâmetros) |

## Registro das execuções e logs

- **`ExecucaoIngestao`** (tabela, visível no admin): fonte, situação, início,
  fim, duração, hash da origem, linhas lidas/inseridas/atualizadas/removidas/
  descartadas, descartes por motivo, correções feitas na origem, caminho do
  arquivo de descartes e, em caso de falha, a mensagem com o rastro do erro.
- **Log em arquivo**: `<LOG_DIR>/ingestao.log` (padrão `logs/` na raiz), com
  rotação de 5 arquivos de até 5 MB, além do console. Registra início, fim,
  contagens, novas tentativas de download e correções na origem.

Exemplo de log:

```
[INFO] apps.ingestao.download: Baixando https://download.inep.gov.br/...
[WARNING] apps.ingestao.pipeline: [INEP_IDEB_OFICIAL] Correção na origem: ideb_regioes_ufs_2025.zip [UF e Regiões (AI)]: coluna 78: VL_INDICADOR_REND_2023 -> VL_INDICADOR_REND_2025
[INFO] apps.ingestao.pipeline: [INEP_IDEB_OFICIAL] Sucesso em 2.3s | lidas=366 inseridas=4021 atualizadas=0 removidas=0 descartadas=0
```

## Resultado da carga

Primeira carga completa (26/11/2026):

| Fonte | Lidas | Gravadas | Descartadas | Tempo |
|---|---:|---:|---:|---:|
| IBGE – Localidades | 5.571 | 5.603 (5 regiões, 27 UFs, 5.571 municípios) | 0 | 0,9 s |
| IBGE – Malhas | 5.570 | 5.570 | 0 | 1,8 s |
| IBGE – População | 128.132 | 128.049 | 83 (`...`) | 112 s |
| IBGE – PIB | 122.540 | 122.465 | 75 (74 `...`, 1 PIB negativo) | 79 s |
| INEP – IDEB municipal | 40.682 linhas da planilha | 356.106 (formato longo) | 0 | 80 s |
| INEP – IDEB oficial | 366 linhas da planilha | 4.021 | 0 | 2,3 s |
| INEP – Censo Escolar | 1.093.151 | 1.227.030 (escolas, dados anuais e resumo) | 191.186 | 163 s |

O tempo da população e do PIB é quase todo de consulta à API do SIDRA (um
período por consulta).

**Conferência com os números oficiais:** as matrículas carregadas batem
exatamente com as divulgadas pelo INEP nos cinco anos (diferença zero), e o
total de escolas de 2025 (178.766) é o oficial.

**Descartes explicados:**

- `escola_nao_esta_em_atividade` (186.927): escolas paralisadas ou extintas,
  filtradas por desenho.
- `infraestrutura_nao_informada` (4.259): todas de 2022, todas sem nenhuma
  matrícula e com toda a infraestrutura em branco na fonte (escolas só de
  atividade complementar). Não afetam nenhum total.
- `valor_indisponivel_na_fonte` (157): municípios ainda não instalados no ano.
- `pib_nao_positivo` (1): **Guamaré (RN), 2012, PIB oficial de −R$ 19 milhões**.
  É o valor publicado pelo IBGE (o município tem forte peso da indústria do
  petróleo, e um valor adicionado negativo pode tornar o PIB negativo). Foi
  mantido fora do banco porque um PIB per capita negativo distorceria as
  comparações, e 2012 está fora do período usado pelo dashboard.

## Testes

`backend/apps/ingestao/tests/` (sem acesso à internet):

| Arquivo | O que garante |
|---|---|
| `test_transformacoes_comum.py` | Leitura de `"200,40"`, `"195,00*"`, `"-"`, `"ND"`, `"ND*"`, `"ND***"`; decimais; nulos |
| `test_transformacoes_ideb.py` | Planilha em miniatura com cabeçalho decorativo e rodapé; formato longo; correção de coluna repetida; fórmula do IDEB; nomes abreviados de UF |
| `test_transformacoes_censo.py` | Os dois layouts do Censo produzem a mesma saída; nulo não vira zero; resumo segue o critério oficial |
| `test_transformacoes_ibge.py` | Município sem microrregião; cabeçalho do SIDRA; `...` |
| `test_carga.py` | Rodar de novo não duplica; valor corrigido é atualizado; o que saiu da fonte é removido só no escopo |
| `test_pipeline.py` | Registro da execução; pulo sem mudança; `--forcar`; falha registrada sem gravar nada; limite de qualidade |
| `test_comando.py` | Ordem das fontes; validação dos argumentos |
