"""
Transformações do ETL: funções puras (sem acesso ao banco ou à rede).

Recebem os dados como estão na fonte e devolvem tabelas (DataFrames) limpas e
padronizadas. Por não dependerem de banco ou de rede, são testadas com
exemplos pequenos que reproduzem cada problema documentado em docs/dados.md.
"""
