# Exploração dos dados

Scripts usados para analisar as fontes antes da modelagem e do ETL. As
conclusões estão em [docs/dados.md](../docs/dados.md). Não são necessários para
executar a plataforma.

| Script | O que faz |
|---|---|
| `baixar_fontes.py` | Baixa as fontes para `<DATA_DIR>/raw/` (cerca de 750 MB; arquivos já baixados são mantidos) |
| `analisar_fontes.py` | Imprime a estrutura de cada fonte, os problemas de qualidade e o teste das perguntas do dashboard |
| `caminhos.py` | Pasta de dados: `DATA_DIR` do `.env` ou, vazia, `data/` do repositório |

## Como executar

Da raiz do repositório, com as dependências de `backend/requirements.txt`
instaladas no Python da máquina:

```bash
python exploracao/baixar_fontes.py
python exploracao/analisar_fontes.py
```

No PowerShell, se os acentos saírem errados: `$env:PYTHONIOENCODING="utf-8"`.

## Observações

- Os scripts investigam os dados. A ingestão com tratamento, carga no banco,
  logs e testes é o ETL (`backend/apps/ingestao/`, ver
  [docs/etl.md](../docs/etl.md)).
- O download do INEP usa o certificado intermediário de `backend/certs/`
  ([README](../backend/certs/README.md)).
