# 009. Modelagem do banco

Aceita em 26/11/2026.

## Contexto

O enunciado pede organização das entidades, integridade, eficiência na
recuperação e agregação e possibilidade de expansão. Os dados chegam em
granularidades diferentes: município (IDEB, população, PIB), escola (Censo
Escolar) e Brasil, região e UF (IDEB oficial). O diagrama e a descrição das
tabelas estão em [modelagem.md](../modelagem.md).

## Decisão

1. O município é o centro do modelo, dentro da hierarquia região → UF →
   município do IBGE.
2. Os códigos oficiais são as chaves primárias (IBGE para territórios, INEP
   para escolas), sem ids internos.
3. O IDEB fica em duas tabelas, `IdebMunicipal` e `IdebOficial`, que herdam
   campos e regras da classe abstrata `IndicadoresIdeb`.
4. O Censo Escolar fica em dois níveis: detalhe por escola e ano (`Escola` e
   `CensoEscola`) e resumo por município, ano e rede
   (`ResumoCensoMunicipio`), calculado pelo ETL.
5. A integridade fica no banco: unicidade e `CHECK` em todas as tabelas de
   dados, cada restrição com um teste.
6. Valores que dá para calcular de forma barata e exata não são guardados
   (PIB per capita).
7. Os indicadores usam `DECIMAL`, e não ponto flutuante.
8. Os contornos dos municípios ficam em `JSONField` (GeoJSON), numa tabela 1
   para 1.

## Por quê

O município é a única unidade comum a todas as fontes. Os códigos oficiais já
são únicos e estáveis, e usar a chave da fonte como chave do banco simplifica
o ETL e dispensa uma tabela de correspondência.

O IDEB oficial de UF e Brasil é ponderado pelo INEP e não pode ser
recalculado a partir dos municípios. Uma tabela única, com município, UF e
região opcionais, teria muitas colunas nulas e regras de unicidade confusas;
a classe abstrata evita repetir campos e regras nas duas.

No Censo, o detalhe preserva a informação original e permite recalcular; o
resumo deixa os gráficos rápidos. O resumo é derivado, mas é recalculado
inteiro a cada carga, então não fica inconsistente.

Validação só no Python pode ser contornada (o `bulk_create`, por exemplo, não
chama as validações dos models). No banco, as regras valem sempre.

Guardar o PIB per capita criaria um valor que poderia divergir do PIB e da
população armazenados. Com `DECIMAL`, 5,8 é guardado exatamente, e
comparações como "IDEB ≥ meta" não erram por arredondamento.

O mapa só precisa desenhar os polígonos, sem consultas espaciais. O PostGIS
exigiria outra imagem de banco e bibliotecas geográficas (GDAL) no backend,
um custo alto sem uso no escopo atual.

## Alternativas

- Uma tabela genérica de indicadores (nome, local, ano, valor): aceita
  indicadores novos sem migration, mas perde os tipos, as restrições
  específicas (IDEB entre 0 e 10) e a clareza das consultas. Para um conjunto
  conhecido de indicadores, tabelas tipadas são mais seguras.
- Só o resumo do Censo: menos dados, mas perde a origem dos números e impede
  detalhar ou recalcular.
- Só o detalhe, agregando na consulta: sem dado duplicado, mas cada gráfico
  agregaria cerca de 180 mil escolas.
- Guardar também as escolas paralisadas e extintas: a fonte não traz
  matrícula nem infraestrutura para elas.

## Consequências

O ETL precisa recalcular o resumo do Censo sempre que carrega o detalhe. Uma
mudança de escala oficial (um IDEB com outra escala, por exemplo) exigiria
ajustar as restrições, com migration. Uma fonte nova entra como uma tabela
ligada ao município, sem alterar as existentes.
