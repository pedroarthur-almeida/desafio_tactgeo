# ADR 004: Fontes e recortes dos dados

Status: aceita · 25/11/2026

## Contexto

A plataforma cruza indicadores educacionais com dados demográficos e
econômicos por município. A análise das fontes está em
[dados.md](../dados.md).

## Decisão

- INEP: resultados do IDEB (por município e valores oficiais por região, UF e
  Brasil) e microdados do Censo Escolar.
- IBGE: Localidades, SIDRA (população e PIB) e Malhas, por API.
- Unidade de análise: município, com agregação por UF, região e Brasil.
- Chave entre fontes: código IBGE. Nome oficial: o do IBGE.
- Abrangência: Brasil. Recorte inicial do dashboard: Pernambuco.
- Períodos: IDEB, edição 2025 (série 2005–2025); Censo Escolar, 2021–2025;
  população, todas as estimativas e o Censo 2022; PIB, 2002–2023.
- Sem interpolação: anos sem estimativa populacional (2007, 2010, 2023) ficam
  sem valor, assim como o PIB per capita desses anos.
- IDEB de UF, região e Brasil: valores oficiais, não a média dos municípios.

## Justificativa

- IDEB: principal indicador de qualidade da educação básica, com série desde
  2005; combina aprendizagem e fluxo.
- Censo Escolar: tamanho das redes, matrículas e infraestrutura, por ano.
  Microdados em vez da Sinopse Estatística: CSV, mesmo conteúdo, por escola.
- IBGE: população, PIB e referência territorial, incluindo os contornos do
  mapa.
- Os arquivos de origem são nacionais; cobrir o Brasil não aumenta o
  download e permite comparar UFs.
- O IDEB oficial de uma UF é ponderado pelo número de alunos e difere da
  média simples dos municípios.

## Alternativas descartadas

- Só Pernambuco: sem comparação entre UFs, com o mesmo volume de download.
- Sinopse Estatística: planilhas com cabeçalhos complexos, redundantes com os
  microdados.
- Só o último ano do Censo: sem série histórica.
- Interpolar a população de 2023: produziria um valor não publicado pelo
  IBGE.
- População por idade (Censo 2022): exige outra consulta pesada ao SIDRA;
  fica como expansão.

## Consequências

- O ETL tem dois leitores do Censo Escolar: arquivo único (até 2024) e
  tabelas por tema (2025).
- O ETL mantém uma tabela de correspondência entre nomes de UF do INEP e
  códigos do IBGE.
- Cerca de 750 MB de download, fora do Git.
- Novas edições entram pelo catálogo de fontes do ETL.
