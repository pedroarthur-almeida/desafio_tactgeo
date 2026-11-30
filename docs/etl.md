# ETL

Ingestão das fontes no PostgreSQL. Decisões de arquitetura no
[ADR 010](decisoes/010-arquitetura-do-etl.md); problemas de cada fonte em
[dados.md](dados.md#problemas-encontrados-e-tratamento).

## Como executar

No Docker, a primeira carga começa sozinha no `docker compose up` (ver
[Atualização automática](#atualização-automática)). Para rodar à mão:

```bash
docker compose exec backend python manage.py ingerir --todas
```

Uma carga de cada vez: se outra estiver em andamento, o comando recusa com
"Já há uma carga dos dados em andamento" (trava no PostgreSQL, em
`apps/ingestao/trava.py`).

Fora do Docker, a partir de `backend/`: `python manage.py ingerir --todas`.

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

A primeira execução baixa cerca de 750 MB para `<DATA_DIR>/raw/`. Num clone
limpo, no container, a carga completa leva cerca de 8 minutos com o download
([resultado](#resultado-da-carga)). Com os arquivos já baixados, o Censo
leva 11 s para ler e transformar os cinco anos e 45 s para gravar as 1,2
milhão de linhas no banco, com `COPY` ([idempotência](#idempotência)). O
resto é rede: o download do INEP e as consultas ao SIDRA, que variam de uma
execução para outra. No pico, a carga do Censo usa cerca de 1,3 GB de
memória; o agendador a roda num processo à parte, que devolve essa memória
ao terminar.

## Atualização automática

O serviço `agendador` do `docker-compose.yml` roda
`manage.py agendar_ingestao --carga-inicial`. Ao iniciar, se alguma fonte
nunca foi carregada com sucesso, ele roda `ingerir --todas`, reaproveitando os
arquivos já baixados; com os dados completos, não faz nada
(`CARGA_AUTOMATICA=0` no `.env` desliga). Depois, executa
`ingerir --todas --atualizar-arquivos` uma vez por mês (padrão: dia 1, às 3h
de Recife; `INGESTAO_DIA` e `INGESTAO_HORA`) e espera a próxima data. Fontes com o mesmo hash da última
carga bem-sucedida são puladas, então uma execução sem novidades não altera o
banco. Uma falha fica no log e no histórico (`ExecucaoIngestao`) e não
interrompe o agendador. Decisão no
[ADR 013](decisoes/013-docker-e-atualizacao-automatica.md).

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
├── trava.py             # uma carga de cada vez (advisory lock do PostgreSQL)
├── versao.py            # versão dos dados, usada nas chaves do cache da API
├── models.py            # ExecucaoIngestao
└── management/commands/
    ├── ingerir.py            # carga de uma ou de todas as fontes
    └── agendar_ingestao.py   # carga inicial e atualização mensal (serviço agendador)
```

Novas edições do IDEB e novos anos do Censo: `catalogo.py`.

Fonte nova: escreva as funções de transformação em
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

Erro em qualquer passo: execução marcada como falha, mensagem e rastro
registrados, transação desfeita.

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

Na planilha oficial do IDEB 2025 por UF (aba dos anos iniciais), o
rendimento de 2025 está publicado como `VL_INDICADOR_REND_2023`, repetindo o
nome da coluna de 2023. Com nome repetido, o pandas devolve um `DataFrame` em
vez de uma `Series` (`'DataFrame' object has no attribute 'str'`).

Verificação pela fórmula do IDEB (nota média × rendimento): com a segunda
coluna, o IDEB de 2025 fecha em 100% das linhas; com a primeira, em 49%.

Tratamento: colunas repetidas são renomeadas pelo ano do bloco em que estão,
e cada correção é registrada no log e em `parametros.correcoes_na_origem`.
Repetição sem correção possível interrompe a leitura.

### Código de coluna vazio na planilha do INEP

Na planilha oficial do Brasil de 2025 (aba dos anos finais), a célula com o
código `VL_OBSERVADO_2023` está vazia, embora os valores estejam publicados.
Sem o código, a coluna era descartada e o Brasil ficava sem o IDEB de 2023 nos
anos finais, em todas as redes; o painel deixava de comparar a variação das
UFs com a do país.

Tratamento: um código vazio entre duas colunas do mesmo tipo
(`VL_OBSERVADO_2021` e `VL_OBSERVADO_2025`) é completado com o ano do
cabeçalho descritivo acima dela ("IDEB 2023 (N x P)"), se houver um único ano
entre os dois. A correção vai para o log e para
`parametros.correcoes_na_origem`; a verificação nota × rendimento continua
valendo para as linhas.

## Validações e descartes

Linhas inválidas são descartadas com motivo. Contagem por motivo em
`ExecucaoIngestao.descartes_por_motivo`; linhas em
`<DATA_DIR>/processed/descartes/<fonte>_<execução>.csv`.

| Validação | Motivo | Fontes |
|---|---|---|
| Município existe no IBGE | `municipio_inexistente` | todas, menos localidades |
| Chave única dentro do lote | `chave_duplicada_na_fonte` | todas |
| Valor dentro da escala (IDEB 0 a 10, aprovação 0 a 100...) | `valor_fora_da_escala` | IDEB |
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

Limite de qualidade: mais de 5% de descartes por motivos inesperados
interrompe a execução antes da gravação (sinal de mudança de formato na
fonte). Filtros previstos (escolas paralisadas, `...` do SIDRA) não contam.

As mesmas regras existem como restrições no banco
([modelagem.md](modelagem.md#integridade)). O ETL descarta só a linha
inválida e registra o motivo; o banco é a garantia final.

## Idempotência

[`carga.py`](../backend/apps/ingestao/carga.py) grava os registros com `COPY`
numa tabela temporária e os passa para a tabela real com um único
`INSERT ... SELECT ... ON CONFLICT DO UPDATE` sobre as restrições de
unicidade:

- registro novo: inserido;
- registro existente: atualizado;
- registro ausente da fonte: removido, só dentro do escopo da carga (no
  Censo, o ano carregado).

Antes da carga, o hash SHA-256 da origem é comparado com o da última execução
bem sucedida da mesma fonte; se igual, a execução termina como "Sem
alterações".

Reexecuções com os dados reais:

| Execução | Resultado |
|---|---|
| Localidades, segunda vez | Sem alterações, em 0,3 s |
| Localidades com `--forcar` | 0 inseridas, 5.603 atualizadas |
| IDEB municipal com `--forcar` | 0 inseridas, 356.106 atualizadas |
| Censo 2025 de novo | 0 inseridas, 387.169 atualizadas, 0 removidas |

## Execuções e logs

`ExecucaoIngestao` (admin e `/api/v1/ingestao/execucoes/`): fonte, situação,
início, fim, hash da origem, contagens, descartes por motivo, correções na
origem, arquivo de descartes e, em caso de falha, mensagem com rastro.

Log: console e `<LOG_DIR>/ingestao.log`, com rotação de 5 arquivos de 5 MB.
No Docker, `LOG_DIR` é o volume `logs` (`/app/logs`); fora dele, a pasta
`logs/` da raiz.

```
[INFO] apps.ingestao.download: Baixando https://download.inep.gov.br/...
[WARNING] apps.ingestao.pipeline: [INEP_IDEB_OFICIAL] Correção na origem: ideb_regioes_ufs_2025.zip [UF e Regiões (AI)]: coluna 78: VL_INDICADOR_REND_2023 -> VL_INDICADOR_REND_2025
[INFO] apps.ingestao.pipeline: [INEP_IDEB_OFICIAL] Sucesso em 2.6s | lidas=366 inseridas=4026 atualizadas=0 removidas=0 descartadas=0
```

Após cada fonte carregada com sucesso, o comando limpa o cache da API, e não
só no fim: o dashboard mostra os dados que já estão no banco. As chaves do
cache também mudam com a versão dos dados (ver [api.md](api.md)), o que cobre
uma carga interrompida antes da limpeza. Enquanto alguma fonte nunca foi
carregada, o dashboard não abre as abas: mostra o progresso de cada fonte e
abre sozinho quando a última termina. Nas cargas seguintes, os dados antigos
ficam no banco até os novos entrarem inteiros, e o painel segue no ar.

## Resultado da carga

Carga completa num clone limpo do repositório, no container (tempos com o
download dos arquivos):

| Fonte | Lidas | Gravadas | Descartadas | Tempo |
|---|---:|---:|---:|---:|
| IBGE, Localidades | 5.571 | 5.603 (5 regiões, 27 UFs, 5.571 municípios) | 0 | 1 s |
| IBGE, Malhas | 5.570 | 5.570 | 0 | 1 s |
| IBGE, População | 128.132 | 128.049 | 83 | 72 s |
| IBGE, PIB | 122.540 | 122.465 | 75 | 75 s |
| INEP, IDEB municipal | 40.682 linhas de planilha | 356.106 (formato longo) | 0 | 78 s |
| INEP, IDEB oficial | 366 linhas de planilha | 4.026 | 0 | 2 s |
| INEP, Censo Escolar | 1.093.151 | 1.227.030 (escolas, dados anuais e resumo) | 191.186 | 251 s |

Total de 1,85 milhão de linhas em 8 minutos. População e PIB dependem da
resposta do SIDRA, um ano por consulta, e já levaram 20 s cada em outra
execução. A carga é reproduzível: num clone limpo, todas as tabelas terminam
com as mesmas contagens.

Matrículas carregadas iguais às divulgadas pelo INEP nos cinco anos; total
de escolas de 2025 igual ao oficial (178.766).

Descartes:

- `escola_nao_esta_em_atividade` (186.927): escolas paralisadas ou extintas.
- `infraestrutura_nao_informada` (4.259): escolas de 2022 sem matrícula e com
  infraestrutura em branco (só atividade complementar). Não afetam nenhum
  total.
- `valor_indisponivel_na_fonte` (157): municípios ainda não instalados no ano.
- `pib_nao_positivo` (1): Guamaré (RN), 2012, PIB oficial de −R$ 19 milhões
  (valor adicionado negativo da indústria do petróleo). Excluído porque
  geraria PIB per capita negativo; fora do período usado pelo dashboard.

## Testes

`backend/apps/ingestao/tests/`, sem acesso à internet:

| Arquivo | O que cobre |
|---|---|
| `test_transformacoes_comum.py` | Leitura de `"200,40"`, `"195,00*"`, `"-"`, `"ND"`, `"ND*"`, `"ND***"`; decimais; nulos |
| `test_transformacoes_ideb.py` | Planilha em miniatura com cabeçalho e rodapé; formato longo; coluna repetida; código de coluna vazio; fórmula do IDEB; nomes abreviados de UF |
| `test_transformacoes_censo.py` | Os dois layouts do Censo com a mesma saída; nulo que não vira zero; critério oficial de escolas no resumo |
| `test_transformacoes_ibge.py` | Município sem microrregião; cabeçalho do SIDRA; `...` |
| `test_carga.py` | Reexecução sem duplicar; atualização de valor corrigido; remoção só dentro do escopo; valor padrão para campo ausente; data de criação mantida na recarga; JSON e chave natural; campo desconhecido recusado |
| `test_pipeline.py` | Registro da execução; pulo quando nada mudou; `--forcar`; falha sem gravar nada; limite de qualidade |
| `test_comando.py` | Ordem das fontes; validação dos argumentos |
| `test_agendador.py` | Próxima data da atualização (virada de mês e de ano); falha na carga sem derrubar o agendador; carga inicial só quando falta fonte e se ligada; carga em processo separado |
| `test_api.py` | Histórico sem detalhes internos; status com as fontes em andamento; resposta em cache invalidada quando uma fonte termina; duas cargas ao mesmo tempo recusadas; cache limpo depois da carga |
