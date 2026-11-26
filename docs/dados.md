# Dados

Este documento descreve as fontes de dados escolhidas, o que foi encontrado na
análise de cada uma (etapa 2) e como cada problema será tratado no ETL
(etapa 4). Os números citados são produzidos por
[`exploracao/analisar_fontes.py`](../exploracao/analisar_fontes.py) e podem ser
reproduzidos.

## Sumário

- [Visão geral](#visão-geral)
- [Fontes](#fontes)
- [Como as fontes se relacionam](#como-as-fontes-se-relacionam)
- [Problemas encontrados e tratamento](#problemas-encontrados-e-tratamento)
- [Dicionário dos campos utilizados](#dicionário-dos-campos-utilizados)
- [Perguntas que os dados respondem](#perguntas-que-os-dados-respondem)
- [Cuidados de interpretação](#cuidados-de-interpretação)
- [Implicações para o dashboard](#implicações-para-o-dashboard)
- [Possíveis expansões](#possíveis-expansões)

---

## Visão geral

A plataforma combina indicadores **educacionais** (INEP) e **demográficos e
econômicos** (IBGE) por **município**, com agregações por UF, região e Brasil.

| Tema | Fonte | Período |
|---|---|---|
| Qualidade do ensino (IDEB, SAEB, aprovação, metas) | INEP – IDEB | 2005–2025 (ensino médio por município: 2017–2025) |
| Escolas, matrículas, docentes, turmas e infraestrutura | INEP – Censo Escolar | 2021–2025 |
| Municípios, UFs e regiões | IBGE – Localidades | atual |
| População | IBGE – SIDRA | 2001–2026 (estimativas) e 2022 (Censo) |
| PIB municipal | IBGE – SIDRA | 2002–2023 |
| Contorno dos municípios (mapa) | IBGE – Malhas | atual |

Todas as fontes são públicas e oficiais.

---

## Fontes

### INEP – Resultados do IDEB

O IDEB (Índice de Desenvolvimento da Educação Básica) combina a **taxa de
aprovação** (fluxo escolar) com a **nota no SAEB** (aprendizagem), numa escala
de 0 a 10. É calculado a cada dois anos para três etapas: anos iniciais do
ensino fundamental (1º ao 5º ano), anos finais (6º ao 9º) e ensino médio.

- **Acesso:** download de arquivos `.zip` contendo planilhas `.xlsx` (não há API).
- **Arquivos usados (edição 2025, publicada em agosto de 2026):**
  - por município, um arquivo por etapa:
    `https://download.inep.gov.br/ideb/resultados/divulgacao_{anos_iniciais|anos_finais|ensino_medio}_municipios_2025.zip`;
  - valores oficiais por região e UF: `.../divulgacao_regioes_ufs_ideb_2025.zip`;
  - valor oficial do Brasil: `.../divulgacao_brasil_ideb_2025.zip`.
- **Cada edição traz a série histórica completa**, então basta a mais recente.
- **Granularidade:** uma linha por município e rede (Federal, Estadual,
  Municipal e "Pública").
- **Cobertura:** 5.569 municípios (anos iniciais e finais) e 5.563 (ensino médio).

### INEP – Microdados do Censo Escolar

Levantamento anual de todas as escolas de educação básica do país.

- **Acesso:** download de arquivos `.zip` contendo CSVs (separador `;`,
  codificação `latin-1`).
- **Arquivos usados:** `https://download.inep.gov.br/dados_abertos/microdados_censo_escolar_{ano}.zip`
  para 2021 a 2024 e `microdados_censo_escolar_2025_.zip` para 2025 (o nome
  publicado pelo INEP termina com `_`).
- **Granularidade:** uma linha por escola, já com os totais da escola
  (matrículas, turmas, docentes) e indicadores de infraestrutura.
- **Mudança de formato em 2025:**
  - **2021–2024:** um único CSV (`microdados_ed_basica_{ano}.csv`), de 370
    colunas em 2021 a 426 em 2024;
  - **2025:** tabelas separadas por tema (`Tabela_Escola`, `Tabela_Matricula`,
    `Tabela_Turma`, `Tabela_Docente`, `Tabela_Gestor_Escolar`,
    `Tabela_Curso_Tecnico`), ligadas pelo código da escola (`CO_ENTIDADE`).

| Ano | Escolas em atividade | Matrículas | Escolas públicas com internet para alunos |
|---|---|---|---|
| 2021 | 180.057 | 46.668.401 | 31,5% |
| 2022 | 184.332 | 47.382.074 | 35,5% |
| 2023 | 180.230 | 47.304.632 | 39,2% |
| 2024 | 181.065 | 47.088.922 | 40,4% |
| 2025 | 180.540 | 46.018.380 | 42,5% |

**Validação com os números oficiais.** Os totais de matrículas calculados a
partir dos microdados conferem com os divulgados pelo INEP nos cinco anos
(46,7 milhões em 2021; 47,4 em 2022; 47,3 em 2023; 47,1 em 2024; 46,0 em
2025), o que valida a leitura dos arquivos. Referências: divulgações do INEP e
do Governo Federal sobre os resultados do Censo Escolar
([2022](https://brasil61.com/n/numero-de-matriculas-na-educacao-basica-sobe-para-patamar-antes-da-pandemia-segundo-censo-escolar-2022-bras237826),
[2023](https://agenciagov.ebc.com.br/noticias/202402/brasil-avanca-em-creches-e-tempo-integral-e-tem-desafio-na-evasao),
[2024](https://download.inep.gov.br/censo_escolar/resultados/2024/apresentacao_coletiva.pdf),
[2025](https://agenciagov.ebc.com.br/noticias/202608/conheca-o-perfil-dos-46-milhoes-de-estudantes-da-educacao-basica-no-dia-do-estudante)).

**Como contar escolas.** O INEP divulga 178,8 mil escolas de educação básica
em 2025, e não as 180.540 "em atividade" da tabela acima. A diferença são as
1.774 escolas ativas sem matrícula de escolarização (só atividade complementar
ou atendimento especializado): 180.540 − 1.774 = 178.766. O indicador
"escolas" da plataforma segue o critério oficial: **escolas em atividade com
matrícula na educação básica**.

### IBGE – API de Localidades

- **Acesso:** API REST, JSON. `https://servicodados.ibge.gov.br/api/v1/localidades/municipios`
- **Conteúdo:** os 5.571 municípios, com UF e região. É a **fonte de referência**
  para códigos e nomes de municípios, UFs e regiões.

### IBGE – API SIDRA (agregados)

- **Acesso:** API REST, JSON. `https://apisidra.ibge.gov.br/values/t/{tabela}/n6/all/v/{variavel}/p/{periodo}`
- **Limite:** cada consulta retorna no máximo 100 mil valores; por isso as
  séries são baixadas um ano por vez.

| Tabela | Variável | Conteúdo | Anos |
|---|---|---|---|
| 6579 | 9324 | População residente estimada | 2001–2006, 2008–2009, 2011–2021, 2024–2026 |
| 4709 | 93 | População residente (Censo 2022) | 2022 |
| 5938 | 37 | PIB a preços correntes (mil R$) | 2002–2023 |

A primeira linha de cada resposta é um cabeçalho descritivo, não um dado.

### IBGE – API de Malhas

- **Acesso:** API REST, GeoJSON.
  `https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR?intrarregiao=municipio&formato=application/vnd.geo+json&qualidade=minima`
- **Conteúdo:** contorno de 5.570 municípios (3,6 MB na qualidade mínima).
  A única propriedade de cada polígono é o código do município (`codarea`).

---

## Como as fontes se relacionam

A chave comum é o **código IBGE do município** (7 dígitos). Ele aparece como
`CO_MUNICIPIO` no INEP, `D1C` no SIDRA, `id` em Localidades e `codarea` na malha.

```
                  IBGE Localidades (referência)
                 Região ─< UF ─< Município (código IBGE)
                                     │
        ┌──────────────┬─────────────┼───────────────┬──────────────┐
        │              │             │               │              │
  IDEB por município  Censo Escolar  População     PIB        Malha (GeoJSON)
  (CO_MUNICIPIO)      (CO_MUNICIPIO) (D1C)         (D1C)      (codarea)

  IDEB oficial por UF ──► UF (identificada pelo NOME, mapeado para o código IBGE)
```

**Os nomes não servem de chave:** o nome do mesmo município pode variar entre
as fontes (ex.: o código 2104552 é "Governador Edison Lobão" no INEP e
"Ribeirãozinho do Maranhão" no IBGE; na edição 2023 do IDEB havia outros cinco
casos, como "Açu"/"Assú"). O nome oficial adotado é sempre o do IBGE.

---

## Problemas encontrados e tratamento

### IDEB (planilhas por município)

| Problema | Exemplo | Tratamento no ETL |
|---|---|---|
| Cabeçalho decorativo de 9 linhas e títulos em dois níveis | linhas "Ministério da Educação", "Taxa de Aprovação - 2005" | Localizar a linha dos códigos de coluna (`SG_UF`, `CO_MUNICIPIO`, ...) e ler a partir dela |
| Linhas de notas de rodapé ao final | 13 a 16 linhas de texto | Manter apenas linhas com código de município de 7 dígitos |
| Formato "largo": um ano por coluna | `VL_OBSERVADO_2005`, ..., `VL_OBSERVADO_2025` | Converter para formato "longo": uma linha por município, rede, etapa e ano |
| Ausências representadas por texto, com significados diferentes | `-` (sem dado), `ND` (participação insuficiente no SAEB), `ND*` (não divulgação solicitada), `ND***` (extravio de provas) | Converter para nulo **e** guardar o motivo da ausência, para o dashboard explicar a falta do dado |
| Números escritos como texto com vírgula decimal | `200,40` (cerca de 24 mil valores nos anos iniciais e finais) | Trocar a vírgula por ponto antes de converter |
| Número com asterisco de nota de rodapé | `195,00*` (196 valores) = média calculada a partir de avaliações estaduais | Remover o asterisco, manter o valor e registrar a observação |
| Rede "Pública" é a **soma** de Federal, Estadual e Municipal | — | Armazenar como rede própria e **nunca somá-la** com as demais |
| Município sem resultado | 2 municípios sem IDEB nos anos iniciais, 8 no ensino médio | Normal (municípios novos ou sem oferta da etapa); ficam sem registro, não com zero |
| Valores extremos legítimos | 41 municípios com IDEB ≥ 9 nos anos iniciais em 2025 (27 no CE, 10 em AL) | Manter (são dados oficiais); sinalizar variações atípicas (ver [Cuidados](#cuidados-de-interpretação)) |

### IDEB oficial por região/UF e Brasil

| Problema | Exemplo | Tratamento no ETL |
|---|---|---|
| UF identificada pelo **nome**, sem código | "Pernambuco" | Mapear nome → código IBGE |
| Nomes abreviados, diferentes dos do IBGE | "R. G. do Norte", "R. G. do Sul", "M. G. do Sul" | Tabela de correspondência explícita no ETL |
| Regiões e UFs misturadas na mesma coluna | "Nordeste", "Maranhão", ... | Separar: o que for região vai para o nível regional |
| Rótulo da rede com chamada de nota de rodapé | "Privada (1)", "Total (3)(4)" | Remover as chamadas `(n)` |
| Uma aba por etapa | "UF e Regiões (AI)", "(AF)", "(EM)" | Ler as três abas |

**Defeito encontrado na carga (etapa 4):** na aba dos anos iniciais da
planilha de regiões e UFs (edição 2025), o rendimento de 2025 foi publicado
com o nome `VL_INDICADOR_REND_2023`, repetindo o de 2023. Confirmado pela
fórmula do IDEB e corrigido pelo ETL ([etl.md](etl.md#correção-de-coluna-com-nome-errado-na-fonte)).

Esses arquivos trazem as redes **Privada** e **Total**, que não existem no nível
municipal, e o **valor oficial** de cada UF, que é ponderado pelo número de
alunos. A média simples dos municípios pode diferir do valor oficial (em PE,
anos iniciais, rede pública, 2025: oficial 5,8; média dos municípios 5,88).
O dashboard usa o valor oficial sempre que mostrar UF, região ou Brasil.

### Censo Escolar

| Problema | Exemplo | Tratamento no ETL |
|---|---|---|
| Escolas paralisadas ou extintas, sem dados de matrícula | 2025: 29.780 paralisadas e 3.872 extintas, de 214.192 | Considerar apenas escolas em atividade (`TP_SITUACAO_FUNCIONAMENTO = 1`) |
| Matrícula **vazia** (não zero) em escolas ativas | 1.774 escolas em 2025 (cerca de 1%): só oferecem atividade complementar ou atendimento especializado | Manter como nulo; não somar como zero; não contar essas escolas no total de escolas (critério oficial do INEP) |
| Soma das etapas maior que o total | 7.250 escolas em 2024: o mesmo aluno conta no ensino médio e no curso técnico | Usar o total oficial `QT_MAT_BAS` como matrícula total; as etapas são usadas apenas individualmente |
| Docentes contados uma vez por escola | um professor que dá aula em duas escolas aparece duas vezes | Somas por município representam **vínculos docentes**, não pessoas; documentar no dashboard |
| Layout diferente em 2025 | arquivo único (2021–2024) × tabelas por tema (2025) | ETL com um leitor para cada layout, produzindo o mesmo formato de saída |
| Número de colunas muda a cada ano | 370 (2021) → 426 (2024) | Selecionar colunas **pelo nome**, nunca pela posição |
| Codificação `latin-1` e separador `;` | — | Informar explicitamente na leitura |
| Arquivos grandes | CSV de 218 MB (2024); 537 MB compactados (2025) | Ler só as colunas necessárias |

Na carga (etapa 4), apareceu mais um caso: em 2022, 4.259 escolas ativas
têm **toda a infraestrutura em branco**. Todas são escolas sem matrícula de
escolarização e são descartadas sem afetar nenhum total
([etl.md](etl.md#resultado-da-carga)).

Não foram encontradas escolas duplicadas, valores fora de 0/1 nos indicadores
de infraestrutura nem códigos de município inexistentes no IBGE.

### IBGE

| Problema | Exemplo | Tratamento no ETL |
|---|---|---|
| Ausência marcada como `...` | 83 valores de população e 74 de PIB (municípios ainda não instalados no ano) | Converter para nulo |
| Anos sem estimativa populacional | 2007, 2010, 2022 e 2023 (anos de Contagem ou Censo) | 2022 vem do Censo (tabela 4709); os demais ficam sem valor, **sem interpolação** |
| Município novo sem microrregião | Boa Esperança do Norte (MT, código 5101837): `microrregiao` nulo na API | Obter UF e região pelo caminho `regiao-imediata` → `regiao-intermediaria` → `UF`, que está sempre preenchido |
| Município sem contorno na malha | o mesmo município (5101837) | O mapa o mostra sem polígono; os demais dados continuam disponíveis |
| PIB negativo publicado pela fonte | Guamaré (RN), 2012: −19.046 mil reais | Descartar com motivo (PIB per capita negativo distorceria as comparações); documentado |
| PIB em **mil reais** | `66351305` = R$ 66,4 bilhões (Recife, 2023) | Converter para reais na carga |
| Primeira linha da resposta do SIDRA é cabeçalho | `{"V": "Valor", "D1C": "Município (Código)", ...}` | Descartar a primeira linha |

### Acesso às fontes

| Problema | Tratamento |
|---|---|
| O servidor `download.inep.gov.br` não envia o certificado intermediário; o Python recusa a conexão (`CERTIFICATE_VERIFY_FAILED`) | Certificado intermediário guardado em `backend/certs/` e somado às autoridades padrão; a verificação de HTTPS continua ativa ([ADR 005](decisoes/005-certificado-intermediario-inep.md)) |
| O servidor do INEP derruba conexões de forma intermitente (`ConnectionResetError`) | Novas tentativas automáticas com espera crescente |
| Links do INEP mudam de padrão entre anos (`sinopses_estatisticas_` → `sinopse_estatistica_`; `..._2025_.zip`) | URLs explícitas por ano na configuração do ETL |

---

## Dicionário dos campos utilizados

### IDEB

| Campo de origem | Significado | Unidade / escala |
|---|---|---|
| `CO_MUNICIPIO` | Código IBGE do município | 7 dígitos |
| `REDE` | Rede de ensino: Federal, Estadual, Municipal, Pública (= soma das três) | — |
| `VL_OBSERVADO_{ano}` | IDEB observado | 0 a 10 |
| `VL_PROJECAO_{ano}` | Meta do IDEB (1º ciclo, até 2021) | 0 a 10 |
| `VL_INDICADOR_REND_{ano}` | Indicador de rendimento (fluxo), componente do IDEB | 0 a 1 |
| `VL_NOTA_MEDIA_{ano}` | Nota média padronizada do SAEB, componente do IDEB | 0 a 10 |
| `VL_NOTA_MATEMATICA_{ano}` | Proficiência média em matemática no SAEB | escala SAEB (~100 a 400) |
| `VL_NOTA_PORTUGUES_{ano}` | Proficiência média em língua portuguesa no SAEB | escala SAEB |
| `VL_APROVACAO_{ano}_SI_4` | Taxa de aprovação da etapa (total) | % |

IDEB = nota média padronizada × indicador de rendimento.

### Censo Escolar

| Campo de origem | Significado |
|---|---|
| `CO_ENTIDADE` | Código da escola |
| `CO_MUNICIPIO` | Código IBGE do município da escola |
| `TP_DEPENDENCIA` | Rede: 1 Federal, 2 Estadual, 3 Municipal, 4 Privada |
| `TP_LOCALIZACAO` | 1 Urbana, 2 Rural |
| `TP_SITUACAO_FUNCIONAMENTO` | 1 Em atividade, 2 Paralisada, 3 Extinta |
| `QT_MAT_BAS` | Matrículas da educação básica (total oficial) |
| `QT_MAT_INF`, `QT_MAT_FUND`, `QT_MAT_MED`, `QT_MAT_EJA`, `QT_MAT_PROF` | Matrículas por etapa: infantil, fundamental, médio, EJA, profissional |
| `QT_DOC_BAS` | Docentes da educação básica (contados uma vez por escola) |
| `QT_TUR_BAS` | Turmas da educação básica |
| `IN_INTERNET_ALUNOS` | Internet disponível para uso dos alunos (0/1) |
| `IN_BIBLIOTECA_SALA_LEITURA` | Biblioteca ou sala de leitura (0/1) |
| `IN_LABORATORIO_INFORMATICA`, `IN_LABORATORIO_CIENCIAS` | Laboratórios (0/1) |
| `IN_QUADRA_ESPORTES` | Quadra de esportes (0/1) |
| `IN_AGUA_POTAVEL` | Fornece água potável (0/1) |
| `IN_ESGOTO_INEXISTENTE`, `IN_ENERGIA_INEXISTENTE` | Sem esgoto / sem energia elétrica (0/1) |
| `IN_ACESSIBILIDADE_INEXISTENTE` | Nenhum recurso de acessibilidade (0/1) |
| `IN_ALIMENTACAO` | Oferece alimentação escolar (0/1) |

O dicionário completo está no arquivo `dicionário_dados_educação_básica.xlsx`,
dentro do `.zip` de cada ano.

---

## Perguntas que os dados respondem

Antes de definir a modelagem, foi verificado se os dados sustentam conclusões
úteis. Resultados da análise (rede pública, mediana dos municípios, salvo
indicação):

**1. A qualidade do ensino melhorou?** Sim, de forma contínua, com uma queda
em 2021 (pandemia).

| Etapa | 2005 | 2011 | 2017 | 2019 | 2021 | 2023 | 2025 |
|---|---|---|---|---|---|---|---|
| Anos iniciais | 3,6 | 4,9 | 5,7 | 5,8 | **5,6** | 5,9 | 6,2 |
| Anos finais | 3,3 | 4,0 | 4,4 | 4,7 | 4,9 | 4,8 | 5,1 |
| Ensino médio | — | — | 3,6 | 4,1 | 4,3 | 4,2 | 4,5 |

**2. Os municípios bateram as metas?** Em sua maioria, não. Na última meta
(2021), atingiram-na 30% dos municípios nos anos iniciais, 20% nos anos finais
e 55% no ensino médio.

**3. Onde a qualidade cai?** Ao longo da trajetória escolar: em 2025, 6,2 nos
anos iniciais → 5,1 nos anos finais → 4,5 no ensino médio.

**4. Municípios mais ricos têm educação melhor?** Pouco: a correlação entre o
PIB per capita (2022, em escala logarítmica) e o IDEB dos anos iniciais (2025)
é fraca (r = 0,27). Há muitos municípios pobres com IDEB alto, o que é uma
informação relevante por si só.

**5. A infraestrutura acompanha o desempenho?** Moderadamente: a correlação do
IDEB dos anos iniciais com o percentual de escolas públicas com quadra (0,38),
biblioteca (0,37), internet para alunos (0,29) e laboratório de ciências (0,27)
é positiva. E a infraestrutura ainda é escassa: em 2025, só 42,5% das escolas
públicas têm internet para alunos, 51,8% têm biblioteca ou sala de leitura e
11,6% têm laboratório de ciências.

**6. Quem atende os alunos?** Em 2025, a rede municipal responde por 50,1% das
matrículas, a estadual por 29,0%, a privada por 20,1% e a federal por 0,8%.

**7. As matrículas estão crescendo?** Não: depois do pico de 47,4 milhões em
2022, caíram para 46,0 milhões em 2025.

Correlação não indica causa; o dashboard apresentará essas relações como
associações.

---

## Cuidados de interpretação

- **2021 (pandemia):** o INEP alerta que os resultados de 2021 foram afetados
  pela pandemia; o dashboard sinaliza esse ano nos gráficos de evolução.
- **Metas só até 2021:** o 1º ciclo de metas do IDEB terminou em 2021, e o
  INEP ainda não definiu metas novas. Comparações com meta param em 2021.
- **Variações atípicas:** entre 2023 e 2025, 53 municípios variaram 2 pontos
  ou mais no IDEB dos anos iniciais (rede pública), e os valores mais altos
  se concentram em CE e AL. Os dados são oficiais e são mantidos como estão; o
  dashboard indica variações fora do comum, sem fazer juízo sobre elas.
- **Agregados oficiais × médias:** para UF, região e Brasil, usar o IDEB oficial
  (ponderado), e não a média dos municípios.
- **Docentes:** somas por município contam vínculos (um professor pode atuar em
  várias escolas).
- **Matrículas por município:** referem-se ao município da **escola**, não ao de
  residência do aluno.
- **PIB per capita:** calculado com a população do mesmo ano. Para 2023 não
  existe estimativa populacional, então o PIB per capita mais recente é o de 2022.

---

## Implicações para o dashboard

Com base nos dados disponíveis e nos padrões dos dashboards de referência do
enunciado (ver [planejamento](planejamento.md#referências-do-enunciado)):

- **Filtros globais:** UF (Pernambuco como seleção inicial), município, etapa
  (anos iniciais, anos finais, ensino médio), rede e ano.
- **Cartões de indicadores:** IDEB mais recente com variação em relação à
  edição anterior; matrículas; escolas; % de escolas com internet para alunos;
  população; PIB per capita.
- **Abas por tema, cada gráfico respondendo a uma pergunta:**
  1. *Qualidade do ensino:* evolução do IDEB (linha, com 2021 sinalizado);
     IDEB por etapa (queda ao longo da trajetória); mapa coroplético por
     município; ranking dos municípios (barras ordenadas); meta × observado.
  2. *Rede e matrículas:* participação das redes (rosca ou barras empilhadas);
     evolução das matrículas 2021–2025.
  3. *Infraestrutura:* % de escolas com cada recurso; evolução 2021–2025;
     infraestrutura × IDEB (dispersão).
  4. *Contexto socioeconômico:* PIB per capita × IDEB (dispersão, um ponto por
     município).
- **Página do município:** todos os indicadores de um município, comparados à
  sua UF e ao Brasil.

### Insights que vão além de mostrar números

O dashboard não deve só exibir indicadores, e sim apontar onde agir. Cada item
abaixo cruza fontes para produzir uma informação que nenhuma delas dá sozinha:

| Insight | Pergunta que responde | Como é calculado |
|---|---|---|
| **Acima do esperado** | Quais municípios têm IDEB maior do que a sua riqueza faria prever? | Diferença entre o IDEB observado e o previsto pelo PIB per capita (regressão sobre todos os municípios). Destaca redes eficientes, cujas práticas podem servir de referência |
| **Onde a trajetória perde qualidade** | Em que municípios o IDEB mais cai entre os anos iniciais e os anos finais? | Diferença entre as duas etapas, por município |
| **Prioridade de infraestrutura** | Onde faltam recursos básicos justamente onde o desempenho é baixo? | Quadrantes: % de escolas com o recurso × IDEB |
| **Comparação com pares** | Como o município está em relação a municípios parecidos? | Posição entre municípios da mesma UF e de porte populacional semelhante |
| **Distância da meta** | Quem estava longe da meta de 2021 e quanto avançou desde então? | Meta 2021 × IDEB 2021, 2023 e 2025 |
| **Queda de matrículas** | Onde as matrículas mais caíram entre 2021 e 2025, e em qual rede? | Variação percentual por município e rede |
| **Variação atípica** | Quais resultados mudaram muito de uma edição para outra? | Variação de 2 pontos ou mais entre edições do IDEB, sinalizada sem juízo de valor |

Cada insight mostra a explicação do cálculo e suas limitações (por exemplo,
"associação, não causa").
- **Avisos contextuais:** motivo da ausência de dado (`ND`, `ND*`, `ND***`),
  impacto da pandemia em 2021 e variações atípicas.

---

## Possíveis expansões

Fontes analisadas e deixadas de fora do escopo atual, que a modelagem deve
permitir incorporar depois:

- **População por idade (Censo 2022, SIDRA tabela 9514):** permitiria estimar
  matrículas por população em idade escolar.
- **Sinopse Estatística do Censo Escolar:** redundante com os microdados, que
  trazem o mesmo conteúdo em formato mais fácil de processar.
- **Censo Escolar anterior a 2021 e outros microdados do INEP** (ENEM, SAEB por
  aluno).
