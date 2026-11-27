# ADR 003: Configuração por variáveis de ambiente

Status: aceita · 25/11/2026

## Contexto

O `settings.py` gerado pelo `startproject` tem a chave secreta no código,
`DEBUG = True` e o banco fixo. A aplicação roda em ambientes diferentes
(desenvolvimento, containers, CI), e credenciais não podem ser versionadas.

## Decisão

- Valores sensíveis ou que variam por ambiente vêm de variáveis de ambiente,
  lidas com `django-environ`.
- Em desenvolvimento, as variáveis ficam em `.env` na raiz (fora do Git). O
  `.env.example` documenta todas.
- O mesmo `.env` alimenta o Django e o `docker-compose.yml`.
- `DJANGO_SECRET_KEY` não tem valor padrão. `DEBUG` é desligado por padrão.

## Alternativas descartadas

- Valores em arquivos de settings por ambiente: as credenciais continuariam
  precisando de uma origem externa. Os settings por ambiente foram adotados
  depois ([ADR 006](006-arquitetura-do-backend.md)), só para separar
  comportamento.
- `python-decouple`: equivalente; o `django-environ` converte listas e
  booleanos diretamente.

## Consequências

- O `.env` precisa ser criado a partir do `.env.example` na instalação.
- Variáveis do ambiente têm prioridade sobre o `.env`, o que permite a um
  container sobrescrever valores (`POSTGRES_HOST=db`).
