# 003. Configuração por variáveis de ambiente

Aceita em 25/11/2026.

## Contexto

O `settings.py` gerado pelo Django traz a chave secreta no código,
`DEBUG = True` e o banco fixo. O projeto roda em lugares diferentes (máquina
de desenvolvimento, containers, CI, a máquina de quem avaliar), e senhas não
podem ir para o repositório.

## Decisão

Tudo que varia entre ambientes ou é sensível vem de variáveis de ambiente,
lidas com `django-environ`. Em desenvolvimento, elas ficam num `.env` na raiz,
fora do Git; o `.env.example`, versionado, documenta cada uma. O mesmo `.env`
alimenta o Django e o `docker-compose.yml`, então as credenciais do banco
ficam num lugar só.

A `DJANGO_SECRET_KEY` não tem valor padrão: sem ela, o projeto não sobe. O
`DEBUG` começa desligado.

## Alternativas

- Valores escritos em arquivos de settings por ambiente: as senhas
  continuariam precisando vir de fora do código. Os arquivos por ambiente
  acabaram adotados depois ([ADR 006](006-arquitetura-do-backend.md)), mas só
  para separar comportamento; valores sensíveis continuam nas variáveis.
- `python-decouple`: equivalente. Escolhi o `django-environ` pela conversão
  de tipos (listas, booleanos, inteiros).

## Consequências

Quem clonar o repositório precisa criar o `.env` a partir do `.env.example`.
Variáveis já definidas no ambiente têm prioridade sobre o `.env`, o que
permite a um container sobrescrever, por exemplo, `POSTGRES_HOST=db`.
