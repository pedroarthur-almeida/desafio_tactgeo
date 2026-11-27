# Dados

As fontes usadas, os problemas de qualidade de cada uma, como o ETL trata
cada problema e o que os dados mostram. Os números citados saem de
[`exploracao/analisar_fontes.py`](../exploracao/analisar_fontes.py) e podem
ser reproduzidos.

- [Visão geral](#visão-geral)
- [Fontes](#fontes)
- [Como as fontes se relacionam](#como-as-fontes-se-relacionam)
- [Problemas encontrados e tratamento](#problemas-encontrados-e-tratamento)
- [Dicionário dos campos usados](#dicionário-dos-campos-usados)
- [Perguntas que os dados respondem](#perguntas-que-os-dados-respondem)
- [Cuidados de interpretação](#cuidados-de-interpretação)
- [O que isso significa para o dashboard](#o-que-isso-significa-para-o-dashboard)
- [Fora do escopo, por enquanto](#fora-do-escopo-por-enquanto)

## Visão geral

A plataforma combina indicadores educacionais do INEP com dados demográficos
e econômicos do IBGE, por município, com agregações por UF, região e Brasil.
Todas as fontes são públicas e oficiais.

| Tema | Fonte | Período |
|---|---|---|
| Qualidade do ensino (IDEB, SAEB, aprovação, metas) | INEP, IDEB | 2005 a 2025 (ensino médio por município: 2017 a 2025) |
| Escolas, matrículas, docentes, turmas e infraestrutura | INEP, Censo Escolar | 2021 a 2025 |
| Municípios, UFs e regiões | IBGE, Localidades | atual |
| População | IBGE, SIDRA | 2001 a 2026 (estimativas) e 2022 (Censo) |
| PIB municipal | IBGE, SIDRA | 2002 a 2023 |
| Contorno dos municípios | IBGE, Malhas | atual |

## Fontes

### INEP: resultados do IDEB

O IDEB (Índice de Desenvolvimento da Educação Básica) junta a taxa de
aprovação (fluxo escolar) com a nota no SAEB (aprendizagem), numa escala de 0
a 10. Sai a cada dois anos para três etapas: anos iniciais do fundamental (1º
ao 5º ano), anos finais (6º ao 9º) e ensino médio.

Não há API, só arquivos `.zip` com planilhas `.xlsx`. Uso a edição 2025,
publicada em agosto de 2026:

- por município, um arquivo por etapa:
  `https://download.inep.gov.br/ideb/resultados/divulgacao_{anos_iniciais|anos_finais|ensino_medio}_municipios_2025.zip`;
- valores oficiais por região e UF: `.../divulgacao_regioes_ufs_ideb_2025.zip`;
- valor oficial do Brasil: `.../divulgacao_brasil_ideb_2025.zip`.

Cada edição traz a série histórica inteira, então basta a mais recente. Há uma
linha por município e rede (federal, estadual, municipal e "pública"),
cobrindo 5.569 municípios nos anos iniciais e finais e 5.563 no ensino médio.

### INEP: microdados do Censo Escolar

Levantamento anual de todas as escolas de educação básica do país, publicado
em `.zip` com CSVs (separador `;`, codificação `latin-1`):
`https://download.inep.gov.br/dados_abertos/microdados_censo_escolar_{ano}.zip`
de 2021 a 2024, e `microdados_censo_escolar_2025_.zip` em 2025 (o nome
publicado termina mesmo com `_`).

Cada linha é uma escola, já com os totais dela (matrículas, turmas, docentes)
e os indicadores de infraestrutura. Até 2024, é um CSV único
(`microdados_ed_basica_{ano}.csv`), que cresceu de 370 colunas em 2021 para
426 em 2024. Em 2025, o INEP passou a publicar tabelas separadas por tema
(`Tabela_Escola`, `Tabela_Matricula`, `Tabela_Turma`, `Tabela_Docente` e
outras), ligadas pelo código da escola (`CO_ENTIDADE`).

| Ano | Escolas em atividade | Matrículas | Escolas públicas com internet para os alunos |
|---|---|---|---|
| 2021 | 180.057 | 46.668.401 | 31,5% |
| 2022 | 184.332 | 47.382.074 | 35,5% |
| 2023 | 180.230 | 47.304.632 | 39,2% |
| 2024 | 181.065 | 47.088.922 | 40,4% |
| 2025 | 180.540 | 46.018.380 | 42,5% |

Os totais de matrículas conferem com os divulgados pelo INEP nos cinco anos
([2022](https://brasil61.com/n/numero-de-matriculas-na-educacao-basica-sobe-para-patamar-antes-da-pandemia-segundo-censo-escolar-2022-bras237826),
[2023](https://agenciagov.ebc.com.br/noticias/202402/brasil-avanca-em-creches-e-tempo-integral-e-tem-desafio-na-evasao),
[2024](https://download.inep.gov.br/censo_escolar/resultados/2024/apresentacao_coletiva.pdf),
[2025](https://agenciagov.ebc.com.br/noticias/202608/conheca-o-perfil-dos-46-milhoes-de-estudantes-da-educacao-basica-no-dia-do-estudante)),
o que valida a leitura dos arquivos.

O número de escolas pede atenção. O INEP divulga 178,8 mil escolas em 2025, e
não as 180.540 em atividade da tabela. A diferença são 1.774 escolas ativas
sem nenhuma matrícula de escolarização (só atividade complementar ou
atendimento especializado). A plataforma segue o critério oficial: conta as
escolas em atividade com matrícula na educação básica.

### IBGE: API de Localidades

`https://servicodados.ibge.gov.br/api/v1/localidades/municipios` devolve os
5.571 municípios com UF e região. É a referência para códigos e nomes de
municípios, UFs e regiões.

### IBGE: API SIDRA

`https://apisidra.ibge.gov.br/values/t/{tabela}/n6/all/v/{variavel}/p/{periodo}`.
Cada consulta devolve no máximo 100 mil valores, então as séries são baixadas
um ano por vez. A primeira linha de cada resposta é um cabeçalho descritivo,
não um dado.

| Tabela | Variável | Conteúdo | Anos |
|---|---|---|---|
| 6579 | 9324 | População residente estimada | 2001–2006, 2008–2009, 2011–2021, 2024–2026 |
| 4709 | 93 | População residente (Censo 2022) | 2022 |
| 5938 | 37 | PIB a preços correntes (mil R$) | 2002–2023 |

### IBGE: API de Malhas

`https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR?intrarregiao=municipio&formato=application/vnd.geo+json&qualidade=minima`
devolve o contorno de 5.570 municípios em GeoJSON (3,6 MB na qualidade
mínima). A única propriedade de cada polígono é o código do município
(`codarea`).

## Como as fontes se relacionam

A chave comum é o código IBGE do município, de 7 dígitos. Ele aparece como
`CO_MUNICIPIO` no INEP, `D1C` no SIDRA, `id` em Localidades e `codarea` na
malha.

```
                  IBGE Localidades (referência)
                 Região ─< UF ─< Município (código IBGE)
                                     │
        ┌──────────────┬─────────────┼───────────────┬──────────────┐
        │              │             │               │              │
  IDEB por município  Censo Escolar  População     PIB        Malha (GeoJSON)
  (CO_MUNICIPIO)      (CO_MUNICIPIO) (D1C)         (D1C)      (codarea)

  IDEB oficial por UF ──► UF (identificada pelo nome, mapeado para o código IBGE)
```

Nomes não servem de chave. O mesmo município pode ter nomes diferentes em cada
fonte: o código 2104552 é "Governador Edison Lobão" no INEP e "Ribeirãozinho
do Maranhão" no IBGE, e na edição 2023 do IDEB havia outros cinco casos, como
"Açu" e "Assú". O nome adotado é sempre o do IBGE.

## Problemas encontrados e tratamento

### IDEB por município

| Problema | Exemplo | Tratamento |
|---|---|---|
| Cabeçalho decorativo de 9 linhas, com títulos em dois níveis | "Ministério da Educação", "Taxa de Aprovação - 2005" | Encontrar a linha com os códigos das colunas (`SG_UF`, `CO_MUNICIPIO`...) e ler a partir dela |
| Notas de rodapé no fim da planilha | 13 a 16 linhas de texto | Manter só linhas com código de município de 7 dígitos |
| Formato largo, um ano por coluna | `VL_OBSERVADO_2005` ... `VL_OBSERVADO_2025` | Converter para uma linha por município, rede, etapa e ano |
| Ausência escrita como texto, com significados diferentes | `-` (sem dado), `ND` (participação insuficiente no SAEB), `ND*` (não divulgação solicitada), `ND***` (extravio de provas) | Gravar nulo e guardar o motivo, para o dashboard explicar a falta |
| Números como texto, com vírgula decimal | `200,40`, em cerca de 24 mil valores | Trocar a vírgula por ponto antes de converter |
| Número com asterisco de nota de rodapé | `195,00*` (196 valores): média calculada a partir de avaliações estaduais | Tirar o asterisco, manter o valor e marcar a observação |
| Rede "pública" é a soma de federal, estadual e municipal | | Guardar como rede própria e nunca somar com as outras |
| Município sem resultado | 2 nos anos iniciais, 8 no ensino médio | Normal (municípios novos ou sem oferta da etapa): fica sem registro, não com zero |
| Valores extremos legítimos | 41 municípios com IDEB ≥ 9 nos anos iniciais em 2025 (27 no CE, 10 em AL) | Manter, porque são oficiais, e sinalizar variações atípicas |

### IDEB oficial por região, UF e Brasil

| Problema | Exemplo | Tratamento |
|---|---|---|
| UF identificada pelo nome, sem código | "Pernambuco" | Mapear o nome para o código IBGE |
| Nomes abreviados | "R. G. do Norte", "M. G. do Sul" | Tabela de correspondência explícita no ETL |
| Regiões e UFs na mesma coluna | "Nordeste", "Maranhão" | Separar o que é região |
| Chamadas de rodapé no rótulo da rede | "Privada (1)", "Total (3)(4)" | Remover as chamadas |
| Uma aba por etapa | "UF e Regiões (AI)", "(AF)", "(EM)" | Ler as três abas |
| Coluna com o nome errado | O rendimento de 2025 publicado como `VL_INDICADOR_REND_2023` na aba dos anos iniciais | Corrigir pelo ano do bloco de colunas, depois de confirmar pela fórmula do IDEB ([etl.md](etl.md#coluna-com-nome-errado-na-planilha-do-inep)) |

Esses arquivos trazem as redes privada e total, que não existem por
município, e o valor oficial de cada UF, ponderado pelo número de alunos. A
média simples dos municípios pode ser diferente: em PE, anos iniciais, rede
pública, 2025, o oficial é 5,8 e a média dos municípios, 5,88. Para UF,
região e Brasil, o dashboard usa sempre o valor oficial.

### Censo Escolar

| Problema | Exemplo | Tratamento |
|---|---|---|
| Escolas paralisadas ou extintas, sem matrícula | Em 2025, 29.780 paralisadas e 3.872 extintas, de 214.192 | Considerar só escolas em atividade (`TP_SITUACAO_FUNCIONAMENTO = 1`) |
| Matrícula vazia (não zero) em escola ativa | 1.774 escolas em 2025, só com atividade complementar ou atendimento especializado | Manter nulo, não somar como zero e não contar no total de escolas |
| Soma das etapas maior que o total | 7.250 escolas em 2024: o mesmo aluno conta no médio e no técnico | Usar `QT_MAT_BAS` como total; as etapas só individualmente |
| Docente contado uma vez por escola | Professor que dá aula em duas escolas aparece duas vezes | Tratar a soma por município como vínculos, não pessoas |
| Layout diferente em 2025 | Arquivo único até 2024, tabelas por tema em 2025 | Um leitor para cada layout, com a mesma saída |
| Número de colunas muda a cada ano | 370 em 2021, 426 em 2024 | Selecionar colunas pelo nome, nunca pela posição |
| Arquivos grandes | CSV de 218 MB em 2024; 537 MB compactados em 2025 | Ler só as colunas necessárias |
| Infraestrutura toda em branco | 4.259 escolas ativas em 2022, todas sem matrícula | Descartar com motivo; nenhum total muda |

Não encontrei escolas duplicadas, indicadores de infraestrutura fora de 0/1
nem códigos de município inexistentes no IBGE.

### IBGE

| Problema | Exemplo | Tratamento |
|---|---|---|
| Ausência marcada como `...` | 83 valores de população e 74 de PIB, de municípios que ainda não existiam no ano | Converter para nulo |
| Anos sem estimativa populacional | 2007, 2010, 2022 e 2023 | 2022 vem do Censo (tabela 4709); os outros ficam sem valor, sem interpolação |
| Município novo sem microrregião | Boa Esperança do Norte (MT, 5101837) | Obter UF e região pelo caminho `regiao-imediata` → `regiao-intermediaria` → `UF` |
| Município sem contorno na malha | O mesmo 5101837 | Aparece no mapa sem polígono; os outros dados continuam disponíveis |
| PIB negativo publicado pela fonte | Guamaré (RN), 2012: −19.046 mil reais | Descartar com motivo, porque um PIB per capita negativo distorceria as comparações |
| PIB em mil reais | `66351305` = R$ 66,4 bilhões (Recife, 2023) | Converter para reais |
| Primeira linha da resposta do SIDRA é cabeçalho | `{"V": "Valor", "D1C": "Município (Código)", ...}` | Descartar |

### Acesso às fontes

| Problema | Tratamento |
|---|---|
| O servidor `download.inep.gov.br` não envia o certificado intermediário, e o Python recusa a conexão (`CERTIFICATE_VERIFY_FAILED`) | Certificado intermediário em `backend/certs/`, somado às autoridades padrão, com a verificação de HTTPS ativa ([ADR 005](decisoes/005-certificado-intermediario-inep.md)) |
| O servidor do INEP derruba conexões de vez em quando (`ConnectionResetError`) | Novas tentativas, com espera crescente |
| O padrão dos links do INEP muda entre anos | URLs explícitas por ano no catálogo do ETL |

## Dicionário dos campos usados

### IDEB

| Campo | Significado | Escala |
|---|---|---|
| `CO_MUNICIPIO` | Código IBGE do município | 7 dígitos |
| `REDE` | Federal, Estadual, Municipal ou Pública (soma das três) | |
| `VL_OBSERVADO_{ano}` | IDEB observado | 0 a 10 |
| `VL_PROJECAO_{ano}` | Meta do IDEB (primeiro ciclo, até 2021) | 0 a 10 |
| `VL_INDICADOR_REND_{ano}` | Indicador de rendimento (fluxo) | 0 a 1 |
| `VL_NOTA_MEDIA_{ano}` | Nota média padronizada do SAEB | 0 a 10 |
| `VL_NOTA_MATEMATICA_{ano}` | Proficiência média em matemática no SAEB | escala SAEB (~100 a 400) |
| `VL_NOTA_PORTUGUES_{ano}` | Proficiência média em língua portuguesa no SAEB | escala SAEB |
| `VL_APROVACAO_{ano}_SI_4` | Taxa de aprovação da etapa | % |

IDEB = nota média padronizada × indicador de rendimento.

### Censo Escolar

| Campo | Significado |
|---|---|
| `CO_ENTIDADE` | Código da escola |
| `CO_MUNICIPIO` | Código IBGE do município da escola |
| `TP_DEPENDENCIA` | Rede: 1 federal, 2 estadual, 3 municipal, 4 privada |
| `TP_LOCALIZACAO` | 1 urbana, 2 rural |
| `TP_SITUACAO_FUNCIONAMENTO` | 1 em atividade, 2 paralisada, 3 extinta |
| `QT_MAT_BAS` | Matrículas da educação básica (total oficial) |
| `QT_MAT_INF`, `QT_MAT_FUND`, `QT_MAT_MED`, `QT_MAT_EJA`, `QT_MAT_PROF` | Matrículas na educação infantil, fundamental, médio, EJA e profissional |
| `QT_DOC_BAS` | Docentes da educação básica (contados uma vez por escola) |
| `QT_TUR_BAS` | Turmas da educação básica |
| `IN_INTERNET_ALUNOS` | Internet para uso dos alunos (0/1) |
| `IN_BIBLIOTECA_SALA_LEITURA` | Biblioteca ou sala de leitura (0/1) |
| `IN_LABORATORIO_INFORMATICA`, `IN_LABORATORIO_CIENCIAS` | Laboratórios (0/1) |
| `IN_QUADRA_ESPORTES` | Quadra de esportes (0/1) |
| `IN_AGUA_POTAVEL` | Água potável (0/1) |
| `IN_ESGOTO_INEXISTENTE`, `IN_ENERGIA_INEXISTENTE` | Sem esgoto, sem energia elétrica (0/1) |
| `IN_ACESSIBILIDADE_INEXISTENTE` | Nenhum recurso de acessibilidade (0/1) |
| `IN_ALIMENTACAO` | Oferece alimentação escolar (0/1) |

O dicionário completo vem dentro do `.zip` de cada ano
(`dicionário_dados_educação_básica.xlsx`).

## Perguntas que os dados respondem

Antes de modelar o banco, quis saber se os dados sustentam conclusões úteis.
Os números abaixo são da rede pública, pela mediana dos municípios, salvo
quando indicado.

A qualidade do ensino melhorou de forma contínua, com uma queda em 2021, por
causa da pandemia:

| Etapa | 2005 | 2011 | 2017 | 2019 | 2021 | 2023 | 2025 |
|---|---|---|---|---|---|---|---|
| Anos iniciais | 3,6 | 4,9 | 5,7 | 5,8 | 5,6 | 5,9 | 6,2 |
| Anos finais | 3,3 | 4,0 | 4,4 | 4,7 | 4,9 | 4,8 | 5,1 |
| Ensino médio | | | 3,6 | 4,1 | 4,3 | 4,2 | 4,5 |

A maioria dos municípios não bateu a última meta (2021): atingiram 30% nos
anos iniciais, 20% nos anos finais e 55% no ensino médio.

A qualidade cai ao longo da trajetória escolar. Em 2025, o IDEB foi de 6,2
nos anos iniciais, 5,1 nos anos finais e 4,5 no ensino médio.

Riqueza explica pouco. A correlação entre o PIB per capita de 2022 (em escala
logarítmica) e o IDEB dos anos iniciais de 2025 é fraca, r = 0,27. Há muitos
municípios pobres com IDEB alto, e isso já é uma informação relevante.

A infraestrutura acompanha o desempenho de forma moderada. A correlação do
IDEB dos anos iniciais com o percentual de escolas públicas com quadra é de
0,38; com biblioteca, 0,37; com internet para os alunos, 0,29; com
laboratório de ciências, 0,27. E a infraestrutura ainda é escassa: em 2025,
só 42,5% das escolas públicas tinham internet para os alunos, 51,8% tinham
biblioteca ou sala de leitura e 11,6%, laboratório de ciências.

A rede municipal concentra metade das matrículas em 2025 (50,1%), seguida da
estadual (29,0%), da privada (20,1%) e da federal (0,8%).

As matrículas estão caindo: depois do pico de 47,4 milhões em 2022, foram
para 46,0 milhões em 2025.

Correlação não é causa, e o dashboard apresenta essas relações como
associações.

## Cuidados de interpretação

- O INEP alerta que os resultados de 2021 foram afetados pela pandemia. O
  dashboard sinaliza esse ano nos gráficos de evolução.
- O primeiro ciclo de metas do IDEB terminou em 2021 e ainda não há metas
  novas, então a comparação com a meta para em 2021.
- Entre 2023 e 2025, 53 municípios variaram 2 pontos ou mais no IDEB dos anos
  iniciais (rede pública), com os valores mais altos concentrados no CE e em
  AL. Os dados são oficiais e ficam como estão; o dashboard aponta as
  variações fora do comum, sem fazer juízo sobre elas.
- Para UF, região e Brasil, vale o IDEB oficial, que é ponderado, e não a
  média dos municípios.
- A soma de docentes por município conta vínculos: o mesmo professor pode
  atuar em várias escolas.
- As matrículas são do município da escola, não do município onde o aluno
  mora.
- O PIB per capita usa a população do mesmo ano. Como não há estimativa
  populacional para 2023, o PIB per capita mais recente é o de 2022.

## O que isso significa para o dashboard

Juntando os dados com os padrões dos dashboards de referência do enunciado
([planejamento](planejamento.md#referências-do-enunciado)):

- Filtros globais de UF (Pernambuco ao abrir), município, etapa, rede e ano.
- Cartões com o IDEB mais recente e a variação desde a edição anterior,
  matrículas, escolas, percentual de escolas com internet para os alunos,
  população e PIB per capita.
- Abas por tema, cada gráfico respondendo a uma pergunta:
  - qualidade do ensino: evolução do IDEB, com 2021 sinalizado; IDEB por
    etapa; mapa por município; ranking; meta × observado;
  - redes e matrículas: participação de cada rede e evolução de 2021 a 2025;
  - infraestrutura: percentual de escolas com cada recurso, evolução e
    relação com o IDEB;
  - contexto socioeconômico: PIB per capita × IDEB, um ponto por município.
- Uma página por município, com os indicadores comparados à UF e ao Brasil.
- Avisos onde o dado pode enganar: o motivo de um resultado ausente (`ND`,
  `ND*`, `ND***`), a pandemia em 2021 e as variações atípicas.

### Insights

Mostrar indicadores não basta; o dashboard também precisa apontar onde agir.
Cada item abaixo cruza fontes para chegar a uma informação que nenhuma delas
dá sozinha:

| Insight | Pergunta | Como é calculado |
|---|---|---|
| Acima do esperado | Quais municípios têm IDEB maior do que a riqueza deles faria prever? | Diferença entre o IDEB observado e o previsto pelo PIB per capita, numa regressão sobre todos os municípios. Destaca redes eficientes, cujas práticas podem servir de referência |
| Onde a trajetória perde qualidade | Em que municípios o IDEB mais cai entre os anos iniciais e os finais? | Diferença entre as duas etapas, por município |
| Prioridade de infraestrutura | Onde faltam recursos justamente onde o desempenho é baixo? | Quadrantes de percentual de escolas com o recurso × IDEB |
| Comparação com pares | Como o município está diante de municípios parecidos? | Posição entre municípios da mesma UF e de porte parecido |
| Distância da meta | Quem estava longe da meta de 2021 e quanto avançou depois? | Meta de 2021 × IDEB de 2021, 2023 e 2025 |
| Queda de matrículas | Onde as matrículas mais caíram de 2021 a 2025, e em qual rede? | Variação percentual por município e rede |
| Variação atípica | Que resultados mudaram muito de uma edição para outra? | Variação de 2 pontos ou mais entre edições, sinalizada sem juízo de valor |

Cada insight vem com a explicação do cálculo e as limitações dele, como
"associação, não causa".

## Fora do escopo, por enquanto

Fontes que analisei e deixei de fora, mas que a modelagem comporta:

- População por idade do Censo 2022 (SIDRA, tabela 9514), que permitiria
  calcular matrículas sobre a população em idade escolar.
- Sinopse Estatística do Censo Escolar, redundante com os microdados.
- Censo Escolar anterior a 2021 e outros microdados do INEP, como ENEM e SAEB
  por aluno.
