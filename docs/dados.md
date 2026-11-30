# Dados

Fontes, problemas de qualidade, tratamento no ETL e principais resultados.
Os números são gerados por
[`exploracao/analisar_fontes.py`](../exploracao/analisar_fontes.py).

- [Visão geral](#visão-geral)
- [Fontes](#fontes)
- [Como as fontes se relacionam](#como-as-fontes-se-relacionam)
- [Problemas encontrados e tratamento](#problemas-encontrados-e-tratamento)
- [Dicionário dos campos usados](#dicionário-dos-campos-usados)
- [Perguntas que os dados respondem](#perguntas-que-os-dados-respondem)
- [Cuidados de interpretação](#cuidados-de-interpretação)
- [Insights](#insights)
- [Análises descartadas](#análises-descartadas)
- [Fora do escopo](#fora-do-escopo)

## Visão geral

Indicadores educacionais (INEP) e demográficos e econômicos (IBGE) por
município, com agregação por UF, região e Brasil.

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

IDEB (Índice de Desenvolvimento da Educação Básica) = taxa de aprovação
(fluxo) × nota no SAEB (aprendizagem), escala de 0 a 10. Bienal, para três
etapas: anos iniciais do fundamental (1º ao 5º ano), anos finais (6º ao 9º) e
ensino médio.

Distribuição: `.zip` com planilhas `.xlsx`, sem API. Edição usada: 2025,
publicada em agosto de 2026.

- por município, um arquivo por etapa:
  `https://download.inep.gov.br/ideb/resultados/divulgacao_{anos_iniciais|anos_finais|ensino_medio}_municipios_2025.zip`;
- valores oficiais por região e UF: `.../divulgacao_regioes_ufs_ideb_2025.zip`;
- valor oficial do Brasil: `.../divulgacao_brasil_ideb_2025.zip`.

Cada edição traz a série histórica completa. Granularidade: município e rede
(federal, estadual, municipal e "pública"). Cobertura: 5.569 municípios nos
anos iniciais e finais, 5.563 no ensino médio.

### INEP: microdados do Censo Escolar

Levantamento anual das escolas de educação básica. Distribuição: `.zip` com
CSVs (separador `;`, codificação `latin-1`), em
`https://download.inep.gov.br/dados_abertos/microdados_censo_escolar_{ano}.zip`
(2021 a 2024) e `microdados_censo_escolar_2025_.zip` (2025; o nome publicado
termina com `_`).

Granularidade: escola, com totais (matrículas, turmas, docentes) e
indicadores de infraestrutura. Layouts:

- 2021 a 2024: CSV único (`microdados_ed_basica_{ano}.csv`), de 370 colunas
  (2021) a 426 (2024);
- 2025: tabelas por tema (`Tabela_Escola`, `Tabela_Matricula`,
  `Tabela_Turma`, `Tabela_Docente` e outras), ligadas por `CO_ENTIDADE`.

| Ano | Escolas em atividade | Matrículas | Escolas públicas com internet para os alunos |
|---|---|---|---|
| 2021 | 180.057 | 46.668.401 | 31,5% |
| 2022 | 184.332 | 47.382.074 | 35,5% |
| 2023 | 180.230 | 47.304.632 | 39,2% |
| 2024 | 181.065 | 47.088.922 | 40,4% |
| 2025 | 180.540 | 46.018.380 | 42,5% |

Os totais de matrículas conferem com os divulgados pelo INEP
([2022](https://brasil61.com/n/numero-de-matriculas-na-educacao-basica-sobe-para-patamar-antes-da-pandemia-segundo-censo-escolar-2022-bras237826),
[2023](https://agenciagov.ebc.com.br/noticias/202402/brasil-avanca-em-creches-e-tempo-integral-e-tem-desafio-na-evasao),
[2024](https://download.inep.gov.br/censo_escolar/resultados/2024/apresentacao_coletiva.pdf),
[2025](https://agenciagov.ebc.com.br/noticias/202608/conheca-o-perfil-dos-46-milhoes-de-estudantes-da-educacao-basica-no-dia-do-estudante)).

Contagem de escolas: o INEP divulga 178.766 escolas em 2025, e não as 180.540
em atividade da tabela. A diferença são 1.774 escolas ativas sem matrícula de
escolarização (só atividade complementar ou atendimento especializado). A
plataforma usa o critério oficial: escola em atividade com matrícula na
educação básica.

### IBGE: API de Localidades

`https://servicodados.ibge.gov.br/api/v1/localidades/municipios`: 5.571
municípios, com UF e região. Referência de códigos e nomes.

### IBGE: API SIDRA

`https://apisidra.ibge.gov.br/values/t/{tabela}/n6/all/v/{variavel}/p/{periodo}`.
Limite de 100 mil valores por consulta: as séries são baixadas um ano por
vez. A primeira linha de cada resposta é cabeçalho.

| Tabela | Variável | Conteúdo | Anos |
|---|---|---|---|
| 6579 | 9324 | População residente estimada | 2001 a 2006, 2008, 2009, 2011 a 2021, 2024 a 2026 |
| 4709 | 93 | População residente (Censo 2022) | 2022 |
| 5938 | 37 | PIB a preços correntes (mil R$) | 2002 a 2023 |

### IBGE: API de Malhas

`https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR?intrarregiao=municipio&formato=application/vnd.geo+json&qualidade=minima`:
contorno de 5.570 municípios em GeoJSON (3,6 MB na qualidade mínima).
Única propriedade de cada polígono: o código do município (`codarea`).

## Como as fontes se relacionam

Chave comum: código IBGE do município (7 dígitos). Nome da coluna em cada
fonte: `CO_MUNICIPIO` (INEP), `D1C` (SIDRA), `id` (Localidades), `codarea`
(Malhas).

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

Nomes não são usados como chave: divergem entre fontes. Exemplo: o código
2104552 é "Governador Edison Lobão" no INEP e "Ribeirãozinho do Maranhão" no
IBGE; na edição 2023 do IDEB havia outros cinco casos ("Açu"/"Assú"). Vale o
nome do IBGE.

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
| Ensino médio sem rede pública por UF | Só estadual, privada e total | Usar a estadual e informar a rede na resposta |
| Coluna com o nome errado | O rendimento de 2025 publicado como `VL_INDICADOR_REND_2023` na aba dos anos iniciais | Corrigir pelo ano do bloco de colunas, depois de confirmar pela fórmula do IDEB ([etl.md](etl.md#coluna-com-nome-errado-na-planilha-do-inep)) |

Esses arquivos trazem as redes privada e total (inexistentes por município) e
o valor oficial de cada UF, ponderado pelo número de alunos. A média simples
dos municípios diverge (PE, anos iniciais, rede pública, 2025: oficial 5,8;
média 5,88). Para UF, região e Brasil, vale o valor oficial.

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

Sem escolas duplicadas, indicadores de infraestrutura fora de 0/1 ou códigos
de município inexistentes no IBGE.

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

Rede pública, mediana dos municípios, salvo indicação.

IDEB por etapa (queda em 2021, efeito da pandemia):

| Etapa | 2005 | 2011 | 2017 | 2019 | 2021 | 2023 | 2025 |
|---|---|---|---|---|---|---|---|
| Anos iniciais | 3,6 | 4,9 | 5,7 | 5,8 | 5,6 | 5,9 | 6,2 |
| Anos finais | 3,3 | 4,0 | 4,4 | 4,7 | 4,9 | 4,8 | 5,1 |
| Ensino médio | | | 3,6 | 4,1 | 4,3 | 4,2 | 4,5 |

- Meta de 2021 (última do primeiro ciclo) atingida por 30% dos municípios nos
  anos iniciais, 20% nos anos finais e 55% no ensino médio.
- Queda ao longo da trajetória escolar: em 2025, 6,2 (anos iniciais), 5,1
  (anos finais) e 4,5 (ensino médio).
- Correlação fraca entre PIB per capita de 2022 (escala logarítmica) e IDEB
  dos anos iniciais de 2025: r = 0,27. Há muitos municípios pobres com IDEB
  alto.
- Correlação do IDEB dos anos iniciais com o percentual de escolas públicas
  com quadra: 0,38; biblioteca: 0,37; internet para os alunos: 0,29;
  laboratório de ciências: 0,27.
- Infraestrutura das escolas públicas em 2025: internet para os alunos em
  42,5%, biblioteca ou sala de leitura em 51,8%, laboratório de ciências em
  11,6%.
- Matrículas por rede em 2025: municipal 50,1%, estadual 29,0%, privada
  20,1%, federal 0,8%.
- Matrículas em queda: 47,4 milhões em 2022, 46,0 milhões em 2025.

Correlações são apresentadas como associação, não como causa.

## Cuidados de interpretação

- 2021: resultados afetados pela pandemia, segundo o INEP. As séries do IDEB
  mostram a edição como publicada; as comparações de matrículas começam em
  2022 (abaixo).
- Metas: o primeiro ciclo terminou em 2021, sem metas novas. Comparação com
  meta só até 2021.
- Variações atípicas: entre 2023 e 2025, 53 municípios variaram 2 pontos ou
  mais no IDEB dos anos iniciais (rede pública), com os valores mais altos no
  CE e em AL. Dados mantidos como publicados; o dashboard sinaliza a variação
  sem juízo de valor.
- Cobertura por rede: cada rede oferece etapas diferentes conforme o estado.
  Em 2025, o ensino médio da rede municipal tem IDEB em 44 municípios do país;
  os anos finais da rede municipal, em 9 dos 22 do Acre e em 1 dos 399 do
  Paraná; o DF é um município só. Percentis, correlações, o esperado na UF e
  os alertas do Onde agir exigem pelo menos 10 municípios; abaixo disso o
  painel avisa e não calcula: some a seção, em vez de mostrar zero ou "nenhum"
  como se fosse resultado, e contagens ("1 de 2") substituem percentuais.
- Dado ausente: a tela diz o motivo real e oferece a escolha que tem dados. Na
  ficha, sem o IDEB do município na etapa, rede e edição, o motivo sai das
  edições em que ele tem resultado: ensino médio antes de 2017 (só havia o
  resultado por estado), rede que nunca ofereceu a etapa, série que acabou ou
  começou depois, ou edição não divulgada no meio da série (o INEP não divulga
  quando poucos alunos fazem o SAEB). Posição, comparação por riqueza e
  alertas saem junto; antes de 2021, sem Censo carregado, matrículas e
  internet também.
- Desigualdade entre municípios: a distância entre os 10% melhores e os 10%
  piores (p90 − p10) é lida em pontos e em proporção da mediana. Quando todos
  sobem, a distância em pontos tende a crescer: de 2005 a 2025, nos anos
  iniciais, ela cresceu em 18 das 27 UFs, mas em proporção caiu em 22. O
  painel só diz "mais desigual" quando cresce nas duas medidas.
- IDEB quase máximo: em 2025, 28 municípios dos anos iniciais (rede pública)
  têm IDEB de 9,5 ou mais, 21 deles no CE, com nota padronizada perto de 10 e
  aprovação de 100%. Em 2019, só 2 passavam de 9. O dado é o publicado pelo
  INEP; o dashboard avisa quando esses casos aparecem no recorte.
- UF, região e Brasil: IDEB oficial (ponderado), não a média dos municípios.
- Docentes: a soma por município conta vínculos, não pessoas.
- Matrículas: atribuídas ao município da escola, não ao de residência do
  aluno.
- População entre anos: as estimativas do IBGE de 2024 em diante foram
  recalibradas pelo Censo 2022. De 2022 a 2025, Pernambuco "cresceria" 5,6%,
  o que não é crescimento real. A população só é usada como porte do
  município (Censo 2022), nunca como variação.
- Matrículas desde 2021: em 2021 a educação infantil ainda estava no fundo da
  queda da pandemia. Na rede privada de PE, ela cresceu 30% só de 2021 para
  2022. As comparações de matrículas começam em 2022, o primeiro Censo com
  aulas presenciais.
- Educação profissional: o técnico integrado ao médio é contado nas duas
  etapas. Somar as etapas com a profissional conta o mesmo aluno duas vezes
  (64 mil em PE, 2025). As comparações por etapa usam infantil, fundamental,
  médio e EJA.
- Ano dos dados: cada edição do IDEB usa o Censo Escolar, o PIB e a
  população do mesmo ano ou do anterior mais próximo. Antes de 2021 não há
  Censo Escolar carregado, e as edições de 2005 a 2019 ficam sem os
  indicadores de escola. Em 2005, a correlação entre renda e IDEB em PE é
  0,18 com o PIB da época; com o de 2022, seria outra.
- PIB per capita: calculado com a população do mesmo ano. Sem estimativa
  populacional para 2023, o mais recente é o de 2022.

## Insights

Como cada indicador do painel é calculado. Os limites são parâmetros no código
(`apps/indicadores/selectors.py` e `frontend/src/hooks/`) e aparecem na API em
`parametros`.

### Alunos sem internet

Soma das matrículas da educação básica (`QT_MAT_BAS`) das escolas públicas em
atividade cuja variável `IN_INTERNET_ALUNOS` do Censo Escolar é 0: internet
disponível para uso dos alunos. Conta alunos, não escolas. Não há respostas
vazias de 2021 a 2025; escolas sem internet nenhuma vêm com 0 nessa variável
e entram na soma.

O Censo tem outras medidas, e a escolha muda muito o número (PE, 2025, rede
pública):

| Variável | Alunos em escolas sem |
|---|---|
| `IN_INTERNET` (qualquer conexão) | 1,1% |
| `IN_INTERNET_ADMINISTRATIVO` | 2,1% |
| `IN_INTERNET_APRENDIZAGEM` (usada no ensino) | 18,5% |
| `IN_INTERNET_ALUNOS` (para uso dos alunos) | 47,9% |

O painel usa `IN_INTERNET_ALUNOS` porque mede o acesso do próprio aluno, e
mostra também o primeiro número: quase todas as escolas têm internet; o que
falta é ela chegar aos alunos. A medida não diz se o aluno tem internet em
casa.

Na ficha, a série de escolas públicas com internet para os alunos (por escola,
não por aluno) marca como atípico o ano com um pico isolado: 30 pontos ou mais
acima ou abaixo dos dois anos vizinhos, que entre si ficam a menos de 15 pontos.
Em Cumaru (PE), por exemplo, a série é 5%, 6%, 77%, 6%, 12%, com 17 a 19 escolas
públicas por ano. A barra aparece só com contorno, e a frase da
tendência não usa esse ano.

O padrão não é de um município só. De 2021 a 2025, 102 dos 5.571 municípios
(1,8%) têm pelo menos um pico assim, 123 no total, espalhados entre 2022 (40),
2023 (44) e 2024 (39), 74 para cima e 49 para baixo. A série nacional sobe sem
saltos (31,5%, 35,4%, 39,2%, 40,4%, 42,5%), então não é um ano carregado errado
pelo ETL. O número de escolas também não muda no ano do pico: muda a resposta
das escolas à pergunta do Censo. Em 111 dos 123 casos a rede tem até 20 escolas
públicas, e em 68 tem até 3, onde uma escola sozinha vale 33 pontos ou mais. Por
isso a ficha diz que o valor "pode ser" erro de declaração, sem afirmar. Em 17
municípios os picos caem em anos seguidos (Corupá, SC: 45%, 30%, 90%, 30%,
100%); aí a série oscila, nenhum ano é marcado e a ficha diz que não há
tendência clara.

### IDEB esperado na UF

Reta com intercepto próprio por UF e inclinação comum (efeito fixo de UF):
IDEB = intercepto da UF + b × ln(PIB per capita). Compara o município com os
de mesma riqueza na mesma UF, sem misturar a política do estado com a do
município. Exige 10 municípios ou mais na UF; abaixo disso fica nulo. O PIB
per capita é o do ano da edição ou do anterior mais próximo.

### Desigualdade entre municípios

Distância entre o 90º e o 10º percentil do IDEB dos municípios (interpolação
linear, como no numpy), por edição, com 10 municípios ou mais. A mudança é
lida em pontos e em proporção da mediana: "mais desigual" só quando cresce
nas duas; "subiram juntos" quando cresce em pontos e não em proporção.

### Peso da nota e da aprovação

O IDEB é nota × rendimento, então ln(IDEB) = ln(nota) + ln(rendimento). A
variância de ln(IDEB) entre os municípios se divide em var(ln nota) +
var(ln rendimento) + 2·cov; a covariância é repartida igualmente. Com 10
municípios ou mais.

### Aprova sem aprender

Indicador de rendimento de 0,98 ou mais e nota padronizada no quartil
inferior do país na mesma etapa, rede e edição.

### Alertas do Onde agir

Seis critérios por município; cada alerta ativo tem uma gravidade de 0 (no
limite) a 1:

| Alerta | Limite | Gravidade 1 em |
|---|---|---|
| Abaixo da mesma riqueza | −0,3 ponto | −1,5 |
| Aprova sem aprender | critério acima | nota 0,8 abaixo do quartil |
| Sem internet | 50% dos alunos | 100% |
| Matrículas em queda | −10% desde 2022 (ensino regular) | −30% |
| Variação atípica | 2 pontos entre edições | 4 pontos |
| Anos finais | 20 posições perdidas em 3 das 4 últimas edições até a escolhida | não há |

A ordem é pelo número de alertas e, no empate, pela soma de 0,5 + 0,5 ×
gravidade de cada um.

Na tabela, toda célula tem o valor do município: colorida quando o alerta
está ativo, em cinza quando está dentro do limite, e "sem dado" quando a
fonte não traz o valor (por exemplo, a variação de quem não tinha IDEB na
edição anterior, ou a passagem para os anos finais de quem não tem os dois
resultados). Célula vazia parecia dado ausente.

### Matrículas

Ensino regular = infantil + fundamental + médio (sem EJA, que oscila muito, e
sem profissional, que repete o técnico integrado ao médio). Comparações a
partir de 2022, o primeiro Censo com aulas presenciais. A API traz também a
variação por porte do município (população do Censo 2022, em seis faixas: até
10 mil habitantes, 10 a 20 mil, 20 a 50 mil, 50 a 100 mil, 100 a 500 mil e 500
mil ou mais). Com a EJA, Custódia (PE) aparecia com queda de 45% de 2021 a
2025; a queda era toda da EJA (de 9,5 mil para 1,7 mil), e o ensino regular
estava estável.

### Manchete da Visão geral

O fato mais incomum do IDEB do recorte entre as UFs, nesta ordem: posição
entre as 3 primeiras ou últimas; maior ou menor variação (sem empate com mais
de uma UF); 0,5 ponto ou mais de distância para o Brasil. Sem nada disso, a
variação comparada à do Brasil. Quando o INEP não publica o IDEB oficial da
rede (a municipal, por UF), a manchete diz isso.

### Título da Aprendizagem

O fato mais incomum do recorte, nesta ordem: parcela de municípios que aprova
sem aprender entre as 3 maiores das UFs; nota explicando menos de 70% das
diferenças de IDEB (reprovação e abandono pesando); desigualdade que cresceu
mais que o IDEB; perda recorrente nos anos finais em 5% dos municípios ou mais;
nenhum município aprovando sem aprender. Sem nada disso, a parcela comparada à
do Brasil. "O que separa os municípios é a aprendizagem" não serve de título:
nos anos iniciais, a nota explica mais de 70% das diferenças em todas as UFs,
e a frase seria a mesma para todas. A análise cujo fato foi para o título da
aba ganha um título pelos números, para não repetir.

A perda recorrente nos anos finais é contada nas 4 últimas edições até a
escolhida, não só até a mais recente. Com menos de 10 municípios no recorte,
a aba não calcula título nem análises.

### Recomendações

Cada "Para quem decide" aponta municípios do recorte: os três de nota mais
baixa entre os que aprovam sem aprender (ou, se a aprovação pesa, os de
aprovação mais baixa); os de IDEB no 10º percentil ou abaixo; os que perdem
posição nos anos finais em mais edições; os três com mais alunos sem internet,
com quantos alunos isso alcança; e o município rico com IDEB abaixo do que
municípios de mesma riqueza costumam ter.

### Entre as UFs

IDEB oficial das 27 UFs na edição escolhida e na anterior. O título diz a
distância até a UF com maior IDEB (ou, se o recorte for ela, até a de menor);
o texto, quantas UFs subiram e quantas estão acima do Brasil. A posição e a
variação do recorte ficam na manchete e nos números da abertura.

### Abertura da Visão geral

Cada número aparece uma vez. O texto abaixo da manchete só diz o que o mapa
mostra. O primeiro número é o IDEB da edição, com a posição entre as UFs e o
valor do Brasil; o segundo, a variação desde a edição anterior; o terceiro, a
parcela de municípios que subiram. Quando a manchete já fala da variação, o
segundo número some; quando fala da posição ("o 2º maior IDEB do país"), o
primeiro fica só com o IDEB, o Brasil e a régua das UFs.

### Evolução comparada ao Brasil

Edições com IDEB oficial do recorte e do Brasil. Se o recorte ficou do mesmo
lado do Brasil em todas, o título diz se a distância caiu, cresceu (0,1 ponto
ou mais) ou se manteve; se trocou de lado, diz desde quando está acima ou
abaixo.

### Posições e empates

Posição = 1 + número de UFs (ou municípios) com valor maior. Empatados dividem
a posição.

## Análises descartadas

Testadas com os dados antes de entrar no painel:

- Perfis de nota × aprovação pela mediana: a aprovação mediana é 99%, então
  "aprovação baixa" seria 98%. Ficou o alerta Aprova sem aprender.
- Acompanhar a mesma turma do 5º ao 9º ano: dá o mesmo resultado que comparar
  as duas etapas no mesmo ano (correlação de 0,77 contra 0,76).
- Perda de posição dos anos iniciais para os finais como análise geral: em
  PE, 114 de 185 municípios ganham posição, e parte disso é regressão à
  média. Aparece só quando a perda é recorrente, como em MG.
- IDEB esperado por uma reta nacional: a UF sozinha explica 42% das
  diferenças entre municípios, e a reta nacional misturava a política do
  estado com a do município. Dentro de PE, a relação entre renda e IDEB é
  praticamente nula (r = −0,10).
- Variação da população cruzada com a das matrículas: a recalibração das
  estimativas pelo Censo 2022 cria um crescimento que não existe (ver
  Cuidados de interpretação).

## Fora do escopo

Fontes analisadas e não incluídas, compatíveis com a modelagem atual:

- População por idade do Censo 2022 (SIDRA, tabela 9514), que permitiria
  calcular matrículas sobre a população em idade escolar.
- Sinopse Estatística do Censo Escolar, redundante com os microdados.
- Censo Escolar anterior a 2021 e outros microdados do INEP, como ENEM e SAEB
  por aluno.
