# 004. Fontes e recortes dos dados

Aceita em 25/11/2026.

## Contexto

O enunciado sugere bases do INEP e do IBGE e pede indicadores educacionais e
demográficos, relacionando fontes diferentes. A escolha precisava sustentar
conclusões úteis sem deixar o ETL desproporcional. A análise completa está em
[dados.md](../dados.md).

## Decisão

- Fontes: do INEP, os resultados do IDEB (por município e os valores oficiais
  por região, UF e Brasil) e os microdados do Censo Escolar; do IBGE,
  Localidades, SIDRA (população e PIB) e Malhas, todas por API.
- Unidade de análise: o município, com agregações por UF, região e Brasil. A
  chave entre as fontes é o código IBGE, e o nome oficial é sempre o do IBGE.
- Abrangência: o Brasil inteiro. O dashboard abre em Pernambuco.
- Períodos: IDEB da edição 2025, que traz a série de 2005 a 2025; Censo
  Escolar de 2021 a 2025; todas as estimativas de população e o Censo 2022;
  PIB de 2002 a 2023.
- Anos sem estimativa populacional (2007, 2010, 2023) ficam sem valor, sem
  interpolação, assim como o PIB per capita desses anos.
- IDEB de UF, região e Brasil vem dos arquivos oficiais, e não da média dos
  municípios.

## Por quê

O IDEB é o principal indicador de qualidade da educação básica, com 20 anos
de série, e junta aprendizagem e fluxo. O Censo Escolar traz o que o IDEB não
tem: tamanho das redes, matrículas e infraestrutura, todo ano. Preferi os
microdados à Sinopse Estatística porque são CSV e trazem o mesmo conteúdo por
escola. O IBGE dá o contexto demográfico e econômico e a referência
territorial, inclusive os contornos do mapa.

A combinação junta fontes com estruturas bem diferentes (planilhas em
formato largo, CSVs de dois layouts, JSON, GeoJSON), o que é justamente o que
o enunciado pede ao falar em padronizar e relacionar fontes. Antes de
decidir, conferi que esses dados respondem às perguntas do dashboard
([dados.md](../dados.md#perguntas-que-os-dados-respondem)).

Os arquivos de origem são nacionais de qualquer forma, então cobrir o Brasil
custa pouco e permite comparar Pernambuco com outras UFs e com o país. Cinco
anos de Censo mostram tendência (o acesso à internet para os alunos subiu de
31,5% para 42,5%) com um volume moderado.

Não interpolar evita mostrar números que nenhuma fonte publicou. E o IDEB
oficial de uma UF é ponderado pelo número de alunos, então a média simples dos
municípios pode ser diferente dele.

## Alternativas

- Só Pernambuco: menos volume, mas sem comparação com outras UFs.
- Sinopse Estatística: planilhas de leitura difícil e redundantes com os
  microdados.
- Só o ano mais recente do Censo: sem tendência.
- Interpolar a população de 2023: daria um PIB per capita de 2023, mas com um
  número que o IBGE não publicou.
- População por idade (Censo 2022): útil para taxas de atendimento escolar,
  mas exige outra consulta pesada ao SIDRA. Fica como expansão.

## Consequências

O ETL precisa de dois leitores do Censo Escolar (arquivo único até 2024,
tabelas por tema em 2025) e de uma tabela de correspondência entre os nomes de
UF do INEP e os códigos do IBGE. São cerca de 750 MB de download, fora do
Git. Quando sair o IDEB 2027 ou um ano novo do Censo, basta atualizar o
catálogo das fontes.
