# Exploração dos dados

Scripts da **etapa 2**: baixar as fontes e analisá-las antes de definir a
modelagem e o ETL. As conclusões estão em [docs/dados.md](../docs/dados.md).

| Script | O que faz |
|---|---|
| `baixar_fontes.py` | Baixa todas as fontes para `<DATA_DIR>/raw/` (cerca de 750 MB; arquivos já baixados são mantidos) |
| `analisar_fontes.py` | Imprime um relatório com a estrutura, os problemas de qualidade e o teste das perguntas do dashboard |
| `caminhos.py` | Define a pasta de dados: a variável `DATA_DIR` do `.env` ou, se vazia, a pasta `data/` do repositório |

## Como executar

A partir da raiz do repositório, com as dependências de `backend/requirements.txt`
instaladas:

```bash
python exploracao/baixar_fontes.py
python exploracao/analisar_fontes.py
```

No Windows, se os acentos aparecerem errados no terminal, defina antes
`$env:PYTHONIOENCODING="utf-8"` (PowerShell).

## Observações

- Estes scripts servem para **investigar** os dados. A ingestão definitiva
  (com tratamento, carga no banco, logs e testes) é feita pelo ETL da etapa 4.
- O download do INEP usa o certificado intermediário guardado em
  `backend/certs/` (ver o [README de lá](../backend/certs/README.md)).
