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
  - `DEBUG` desligado por padrão (depois do [ADR 006](006-arquitetura-do-backend.md),
    cada ambiente define o seu, sem variável).

## Alternativas consideradas

- **Valores escritos em arquivos de settings por ambiente** (`dev.py`,
  `prod.py`): as senhas continuariam precisando vir de algum lugar fora do
  código. Os arquivos por ambiente foram adotados depois
  ([ADR 006](006-arquitetura-do-backend.md)), mas só para separar
  comportamento; valores sensíveis seguem nas variáveis de ambiente.
- **python-decouple:** equivalente para este caso; o django-environ foi
  escolhido por converter tipos (listas, booleanos, inteiros) de forma direta.

## Consequências

- Quem clonar o repositório precisa criar o `.env` a partir do
  `.env.example` (passo descrito no README).
- Variáveis já definidas no ambiente têm prioridade sobre o `.env`, o que
  permite aos containers sobrescrever valores (por exemplo,
  `POSTGRES_HOST=db`).
