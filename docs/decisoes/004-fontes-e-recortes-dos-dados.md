# ADR 004 – Fontes e recortes dos dados

**Status:** aceita · **Etapa:** 2

## Contexto

O enunciado sugere bases do INEP e do IBGE e pede indicadores educacionais e
demográficos, relacionando fontes diferentes. A escolha precisa permitir
conclusões úteis e um dashboard rico, sem tornar o ETL desproporcional ao prazo.
A análise completa está em [docs/dados.md](../dados.md).

## Decisão

1. **Fontes:**
   - INEP: resultados do **IDEB** (por município, e valores oficiais por
     região/UF e Brasil) e **microdados do Censo Escolar**;
   - IBGE: **Localidades**, **SIDRA** (população e PIB) e **Malhas**, todas por API.
2. **Unidade de análise:** o **município**, com agregações por UF, região e
   Brasil. A chave entre as fontes é o **código IBGE**; nomes nunca são usados
   como chave, e o nome oficial é o do IBGE.
3. **Abrangência:** **todo o Brasil**. O dashboard abre com Pernambuco selecionado.
4. **Períodos:**
   - IDEB: **edição 2025** (a mais recente, publicada em agosto de 2026), que
     traz a série de 2005 a 2025;
   - Censo Escolar: **2021 a 2025** (cinco anos de tendência, incluindo os anos
     do IDEB 2021, 2023 e 2025);
   - População: todas as estimativas disponíveis e o Censo 2022;
   - PIB: 2002 a 2023.
5. **Sem interpolação:** anos sem estimativa populacional (2007, 2010, 2023)
   ficam sem valor, e indicadores que dependem deles (PIB per capita) também.
6. **Valores oficiais para agregados:** IDEB de UF, região e Brasil vem dos
   arquivos oficiais, e não da média dos municípios.

## Motivos

- **IDEB** é o principal indicador de qualidade da educação básica e tem 20
  anos de série; combina aprendizagem e fluxo escolar.
- **Censo Escolar** traz o que o IDEB não tem: tamanho das redes, matrículas e
  infraestrutura, todos anuais. Os **microdados** foram preferidos à Sinopse
  Estatística porque são CSV (a Sinopse é um conjunto de planilhas com
  cabeçalhos complexos) e trazem o mesmo conteúdo por escola.
- **IBGE** fornece o contexto demográfico e econômico (população, PIB) e a
  referência territorial (municípios, UFs, regiões, contornos para o mapa).
- A combinação gera fontes com estruturas realmente distintas (planilhas em
  formato largo, CSVs de layouts diferentes, JSON, GeoJSON), o que atende ao
  requisito de padronizar e relacionar diferentes fontes.
- A análise confirmou que essas fontes respondem às perguntas do dashboard (ver
  [Perguntas que os dados respondem](../dados.md#perguntas-que-os-dados-respondem)).
- **Brasil inteiro** custa pouco a mais (o volume é o mesmo dos arquivos
  nacionais) e permite comparar Pernambuco com outras UFs e com o país.
- **Censo de 2021 a 2025:** os arquivos anteriores a 2025 têm o mesmo layout e
  todas as colunas necessárias; cinco anos mostram tendências (por exemplo, o
  acesso à internet para alunos subiu de 31,5% para 42,5%) com volume moderado.
- **Não interpolar** evita apresentar números que nenhuma fonte publicou.
- **Valores oficiais:** o IDEB de uma UF é ponderado pelo número de alunos, e
  a média simples dos municípios pode diferir dele.

## Alternativas consideradas

- **Só Pernambuco:** volume menor, mas sem comparação com outras UFs; e os
  arquivos de origem são nacionais de qualquer forma.
- **Sinopse Estatística do Censo Escolar:** planilhas de difícil leitura;
  redundante com os microdados.
- **Censo Escolar só do ano mais recente:** sem tendência.
- **Interpolar a população de 2023:** daria um PIB per capita de 2023, mas com
  um número calculado por nós e não publicado pelo IBGE.
- **População por idade (Censo 2022):** útil para taxas de atendimento escolar,
  mas exige outra consulta pesada ao SIDRA; registrada como expansão futura.

## Consequências

- O ETL precisa de **dois leitores do Censo Escolar** (layout único até 2024 e
  tabelas por tema em 2025), com a mesma saída.
- O ETL precisa de uma **tabela de correspondência** entre os nomes de UF do
  INEP e os códigos do IBGE.
- O volume baixado é de cerca de 750 MB (a maior parte é o Censo Escolar 2025),
  que não é versionado.
- Quando o INEP publicar o IDEB 2027 ou novos anos do Censo, basta ajustar a
  configuração das fontes.
