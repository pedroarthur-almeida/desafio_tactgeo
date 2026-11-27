# 006. Arquitetura do backend

Aceita em 26/11/2026.

## Contexto

O enunciado avalia a organização e a arquitetura da aplicação e a qualidade
do código, e pede uma modelagem que permita expansão. Até aqui, o backend era
o projeto gerado pelo `startproject`: um `settings.py` e nenhum app.

## Decisão

As configurações ficam separadas por ambiente, e cada arquivo contém só o que
difere da base. O ambiente é escolhido por `DJANGO_SETTINGS_MODULE`:

```
config/settings/
├── base.py          # comum a todos
├── development.py   # DEBUG ligado; padrão do manage.py
├── test.py          # usado pelo pytest
└── production.py    # HTTPS, cookies seguros, HSTS; padrão do wsgi/asgi
```

O código fica em um app por domínio, dentro de `apps/`:

| App | Responsabilidade |
|---|---|
| `core` | Código compartilhado: modelo de usuário, modelo base com datas e, na API, formato de erro e paginação |
| `territorios` | Regiões, UFs e municípios |
| `educacao` | IDEB e Censo Escolar |
| `socioeconomico` | População e PIB |
| `ingestao` | ETL: leitura de cada fonte, tratamento, carga e registro das execuções |
| `indicadores` | Consultas que cruzam domínios (resumo, tabela por município, ficha); sem tabelas próprias ([ADR 011](011-api.md)) |

As dependências vão numa direção só: `educacao` e `socioeconomico` dependem
de `territorios`; `ingestao` e `indicadores` dependem dos apps de dados (um os
alimenta, o outro os cruza); nenhum app de dados depende deles.

Dentro de cada app, os arquivos têm papéis fixos:

| Arquivo | Papel |
|---|---|
| `models.py` | Tabelas, restrições e índices |
| `querysets.py` | Filtros reutilizáveis, como `.rede_publica()` e `.da_uf("PE")` |
| `selectors.py` | Consultas de leitura e agregações usadas pela API |
| `serializers.py` | Formato de entrada e saída da API, com validação |
| `filters.py` | Filtros da API (`django-filter`) |
| `views.py`, `urls.py` | Endpoints, somente leitura |
| `tests/` | Testes do app |

As views são finas, sem regra de negócio. Agregações ficam nos selectors, e
regras de carga, no ETL.

Também: modelo de usuário próprio (`core.Usuario`) desde a primeira
migration, como recomenda a documentação do Django; API versionada no caminho
(`/api/v1/`); e nada de signals, para os efeitos colaterais ficarem
explícitos no código que os causa.

## Alternativas

- Um app com tudo: mais simples no começo, mas mistura responsabilidades e
  dificulta incluir uma fonte nova.
- Apps por fonte (`ibge`, `inep`): organiza o código por quem publica o dado,
  e não pelo que ele significa. Um indicador de educação vindo do IBGE ficaria
  no lugar errado.
- Lógica nas views ou nos serializers: comum em projetos pequenos, mas deixa
  as agregações difíceis de testar e reaproveitar.
- Um settings só, com `if DEBUG:`: espalha as diferenças entre ambientes pelo
  arquivo.

## Consequências

Uma fonte nova significa um model no app do domínio, um pipeline em
`ingestao/fontes/` e, se for o caso, um endpoint, sem mexer no resto. São
mais arquivos por app, mas cada um tem um papel previsível. Criar o modelo de
usuário próprio exigiu recriar o banco de desenvolvimento, que ainda estava
vazio.
