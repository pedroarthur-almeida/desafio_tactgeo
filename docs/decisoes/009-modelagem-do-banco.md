# ADR 009 – Modelagem do banco de dados

**Status:** aceita · **Etapa:** 3

## Contexto

O enunciado pede uma modelagem com organização das entidades, integridade,
eficiência na recuperação e agregação e possibilidade de expansão. Os dados
vêm de fontes com granularidades diferentes: município (IDEB, população, PIB),
escola (Censo Escolar) e Brasil, região e UF (IDEB oficial). O diagrama e a
descrição completa estão em [modelagem.md](../modelagem.md).

## Decisão

1. **Município como centro do modelo**, com a hierarquia região → UF →
   município do IBGE.
2. **Códigos oficiais como chave primária** (IBGE para territórios, INEP para
   escolas), em vez de identificadores internos.
3. **IDEB em duas tabelas com base abstrata comum:** `IdebMunicipal` e
   `IdebOficial` (Brasil, região, UF), herdando os mesmos campos e regras de
   `IndicadoresIdeb`.
4. **Censo Escolar em dois níveis:** detalhe por escola e ano (`Escola` +
   `CensoEscola`) e resumo por município, ano e rede (`ResumoCensoMunicipio`),
   calculado pelo ETL.
5. **Integridade no próprio banco:** unicidade e restrições de verificação
   (`CHECK`) em todas as tabelas de dados, cada uma coberta por um teste.
6. **Valores derivados não são armazenados** quando podem ser calculados de
   forma barata e exata (PIB per capita).
7. **`DECIMAL` para indicadores**, e não ponto flutuante.
8. **Contornos dos municípios em `JSONField`** (GeoJSON), numa tabela 1 para 1.

## Motivos

- **Município como centro:** é a única unidade comum a todas as fontes.
- **Códigos oficiais como chave:** já são únicos e estáveis, evitam uma
  tabela de correspondência entre "id interno" e "código IBGE" e tornam o ETL
  mais simples (a chave da fonte é a chave do banco).
- **Duas tabelas de IDEB:** os valores oficiais de UF e Brasil são
  ponderados pelo INEP e não podem ser recalculados a partir dos municípios.
  Uma tabela única com município, UF e região opcionais teria muitas colunas
  nulas e regras de unicidade confusas. A base abstrata evita repetir campos
  e regras.
- **Detalhe e resumo do Censo:** o detalhe preserva a informação original e
  permite recalcular; o resumo deixa os gráficos rápidos. O resumo é derivado,
  mas é recalculado inteiro a cada carga, então não fica inconsistente.
- **Integridade no banco:** validações só no Python podem ser contornadas
  (por exemplo, por `bulk_create`, que não chama as validações dos models).
  No banco, valem sempre.
- **PIB per capita calculado:** a divisão é trivial, e guardar o resultado
  criaria um valor que poderia divergir do PIB e da população armazenados.
- **`DECIMAL`:** valores como 5,8 são guardados exatamente; com ponto
  flutuante, comparações como "IDEB ≥ meta" podem errar por arredondamento.
- **`JSONField` em vez de PostGIS:** o mapa só precisa desenhar os
  polígonos, não fazer consultas espaciais. PostGIS exigiria outra imagem de
  banco e bibliotecas geográficas (GDAL) no backend, um custo alto sem uso no
  escopo atual.

## Alternativas consideradas

- **Modelo genérico de indicadores** (uma tabela `valor_indicador` com nome
  do indicador, local, ano e valor): flexível para adicionar indicadores sem
  migration, mas perde tipos, restrições específicas (IDEB entre 0 e 10) e
  clareza nas consultas. Para um conjunto conhecido de indicadores, tabelas
  tipadas são mais seguras e legíveis.
- **Só o resumo do Censo, sem o detalhe por escola:** menos dados, mas perde
  a origem do número e impede recalcular ou detalhar.
- **Só o detalhe, agregando na consulta:** sem dados duplicados, mas cada
  gráfico agregaria cerca de 180 mil escolas.
- **Armazenar também escolas paralisadas e extintas:** a fonte não traz
  matrículas nem infraestrutura para elas; só aumentaria o volume.
- **Tabela única de IDEB com abrangência e chaves opcionais:** ver motivos.

## Consequências

- O ETL precisa recalcular o resumo do Censo sempre que carregar o detalhe.
- Mudanças nas escalas oficiais (por exemplo, um IDEB com outra escala)
  exigiriam ajustar as restrições, com migration.
- Uma fonte nova entra como uma tabela nova ligada ao município, sem alterar
  as existentes.
