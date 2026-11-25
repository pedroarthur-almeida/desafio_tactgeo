# ADR 003 – Configuração por variáveis de ambiente

**Status:** aceita · **Etapa:** 1

## Contexto

O `settings.py` gerado pelo Django traz a chave secreta escrita no código,
`DEBUG = True` e o banco fixo. O projeto vai rodar em lugares diferentes: na
máquina de desenvolvimento, em containers e na máquina de quem avaliar. Senhas
não podem ir para o repositório.

## Decisão

- Ler todas as configurações que variam entre ambientes ou são sensíveis a
  partir de **variáveis de ambiente**, com a biblioteca **django-environ**.
- Em desenvolvimento, as variáveis vêm de um arquivo **`.env` na raiz** do
  repositório, que fica fora do Git. O **`.env.example`**, versionado, documenta
  cada variável.
- O mesmo `.env` alimenta o Django e o `docker-compose.yml`, para que as
  credenciais do banco fiquem definidas em um só lugar.
- Valores padrão seguros:
  - `DJANGO_SECRET_KEY` **não tem valor padrão**: sem ela, o projeto não sobe;
  - `DJANGO_DEBUG` é `False` por padrão.

## Alternativas consideradas

- **Vários arquivos de settings** (`dev.py`, `prod.py`): mais arquivos para
  manter e as senhas continuariam precisando vir de algum lugar fora do código.
- **python-decouple:** equivalente para este caso; o django-environ foi
  escolhido por converter tipos (listas, booleanos, inteiros) de forma direta.

## Consequências

- Quem clonar o repositório precisa criar o `.env` a partir do
  `.env.example` (passo descrito no README).
- Variáveis já definidas no ambiente têm prioridade sobre o `.env`, o que
  permite aos containers sobrescrever valores (por exemplo,
  `POSTGRES_HOST=db`).
