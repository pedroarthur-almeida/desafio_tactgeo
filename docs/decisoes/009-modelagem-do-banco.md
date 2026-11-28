# ADR 009: Modelagem do banco

Status: aceita · 26/11/2026

## Contexto

Os dados chegam em granularidades diferentes: município (IDEB, população,
PIB), escola (Censo Escolar) e Brasil, região e UF (IDEB oficial). Diagrama e
descrição das tabelas em [modelagem.md](../modelagem.md).

## Decisão

1. Município como centro do modelo, na hierarquia região → UF → município.
2. Códigos oficiais como chave primária (IBGE para territórios, INEP para
   escolas).
3. IDEB em duas tabelas, `IdebMunicipal` e `IdebOficial`, com campos e regras
   herdados da classe abstrata `IndicadoresIdeb`.
4. Censo Escolar em dois níveis: detalhe por escola e ano (`Escola`,
   `CensoEscola`) e resumo por município, ano e rede
   (`ResumoCensoMunicipio`), recalculado pelo ETL.
5. Integridade no banco: unicidade e `CHECK` em todas as tabelas de dados,
   cada restrição com teste.
6. Valores deriváveis de forma exata não são armazenados (PIB per capita).
7. `DECIMAL` para indicadores.
8. Contornos em `JSONField` (GeoJSON), em tabela 1:1 com o município.

## Justificativa

- O município é a única unidade comum a todas as fontes.
- Códigos oficiais são únicos e estáveis; a chave da fonte é a chave do
  banco, sem tabela de correspondência.
- O IDEB oficial é ponderado pelo INEP e não é recalculável a partir dos
  municípios. Uma tabela única teria chaves opcionais e unicidade ambígua.
- Detalhe do Censo preserva a origem; resumo evita agregar 180 mil escolas
  por consulta. O resumo é recalculado inteiro a cada carga.
- Restrições no banco valem também para `bulk_create`, que ignora as
  validações dos models.
- PIB per capita armazenado poderia divergir do PIB e da população.
- `DECIMAL` evita erro de arredondamento em comparações como "IDEB ≥ meta".
- O mapa só desenha polígonos; PostGIS exigiria outra imagem de banco e GDAL
  no backend sem uso atual.

## Alternativas descartadas

- Tabela genérica de indicadores (nome, local, ano, valor): perde tipos,
  restrições específicas e clareza das consultas.
- Só o resumo do Censo: perde a origem e impede recalcular.
- Só o detalhe: agregação de 180 mil escolas a cada gráfico.
- Armazenar escolas paralisadas e extintas: a fonte não traz matrícula nem
  infraestrutura para elas.

## Consequências

- O ETL recalcula o resumo do Censo a cada carga do detalhe.
- Mudança de escala de um indicador exige migration nas restrições.
- Fontes novas entram como tabelas ligadas ao município.
