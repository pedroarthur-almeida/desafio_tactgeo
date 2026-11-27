# ADR 006: Arquitetura do backend

Status: aceita · 26/11/2026

## Contexto

O backend partia do layout do `startproject`: um único `settings.py` e
nenhum app. O projeto tem domínios distintos (territórios, educação, dados
socioeconômicos, ingestão) e precisa receber novas fontes sem reestruturação.

## Decisão

Settings por ambiente, selecionados por `DJANGO_SETTINGS_MODULE`:

```
config/settings/
├── base.py          # comum a todos
├── development.py   # DEBUG ligado; padrão do manage.py
├── test.py          # pytest
└── production.py    # HTTPS, cookies seguros, HSTS; padrão do wsgi/asgi
```

Um app por domínio, em `apps/`:

| App | Responsabilidade |
|---|---|
| `core` | Modelo de usuário, modelo base com datas, formato de erro e paginação da API |
| `territorios` | Regiões, UFs e municípios |
| `educacao` | IDEB e Censo Escolar |
| `socioeconomico` | População e PIB |
| `ingestao` | ETL e registro das execuções |
| `indicadores` | Consultas que cruzam domínios; sem tabelas ([ADR 011](011-api.md)) |

Dependências em uma direção: `educacao` e `socioeconomico` dependem de
`territorios`; `ingestao` e `indicadores` dependem dos apps de dados; nenhum
app de dados depende deles.

Camadas de cada app:

| Arquivo | Papel |
|---|---|
| `models.py` | Tabelas, restrições e índices |
| `querysets.py` | Filtros reutilizáveis (`.rede_publica()`, `.da_uf("PE")`) |
| `selectors.py` | Consultas de leitura e agregações |
| `serializers.py` | Entrada e saída da API, com validação |
| `filters.py` | Filtros da API (`django-filter`) |
| `views.py`, `urls.py` | Endpoints somente leitura |
| `tests/` | Testes do app |

Regras:

- Views sem regra de negócio; agregações nos selectors; regras de carga no
  ETL.
- Modelo de usuário próprio (`core.Usuario`) desde a primeira migration.
- API versionada no caminho (`/api/v1/`).
- Sem signals: efeitos colaterais explícitos no código que os causa.

## Alternativas descartadas

- App único: mistura responsabilidades.
- Apps por fonte (`ibge`, `inep`): organiza pelo publicador, não pelo
  significado do dado.
- Lógica em views ou serializers: agregações difíceis de testar e reutilizar.
- Settings único com `if DEBUG:`: diferenças entre ambientes espalhadas.

## Consequências

- Fonte nova: model no app do domínio, pipeline em `ingestao/fontes/` e, se
  necessário, endpoint.
- Mais arquivos por app, com papéis previsíveis.
