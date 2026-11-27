# ADR 006 – Arquitetura do backend

**Status:** aceita · **Etapa:** 3

## Contexto

O enunciado avalia "organização e arquitetura da aplicação", "qualidade e
legibilidade do código" e pede uma modelagem com "possibilidade de expansão".
Até a etapa 2, o backend era apenas o projeto gerado pelo `startproject`: um
único `settings.py` e nenhum app. A estrutura foi revisada com base nas boas
práticas de projetos Django em produção (configurações por ambiente, apps por
domínio, separação de responsabilidades).

## Decisão

### Configurações por ambiente

```
config/settings/
├── base.py          # comum a todos
├── development.py   # DEBUG ligado; padrão do manage.py
├── test.py          # usado pelo pytest
└── production.py    # HTTPS, cookies seguros, HSTS; padrão do wsgi/asgi
```

O ambiente é escolhido por `DJANGO_SETTINGS_MODULE`. Cada arquivo contém
apenas o que difere da base.

### Um app por domínio, dentro de `apps/`

| App | Responsabilidade |
|---|---|
| `core` | Código compartilhado: modelo de usuário, modelo base com datas de criação/atualização e, na API, formato de erro e paginação |
| `territorios` | Referência territorial do IBGE: regiões, UFs e municípios |
| `educacao` | Indicadores do INEP: IDEB e Censo Escolar |
| `socioeconomico` | Indicadores do IBGE: população e PIB |
| `ingestao` | ETL: leitura de cada fonte, tratamento, carga e registro das execuções |
| `indicadores` | Consultas que cruzam domínios (resumo, tabela analítica, ficha do município); sem tabelas próprias. Incluído na etapa 5 ([ADR 011](011-api.md)) |

A direção das dependências é única: `educacao` e `socioeconomico` dependem de
`territorios` (todo indicador pertence a um município); `ingestao` e
`indicadores` dependem dos apps de dados (um os alimenta, o outro os cruza);
nenhum app de dados depende deles.

### Camadas dentro de cada app

| Arquivo | Papel |
|---|---|
| `models.py` | Tabelas, restrições de integridade e índices |
| `querysets.py` | Filtros reutilizáveis (ex.: `.rede_publica()`, `.da_uf("PE")`) |
| `selectors.py` | Consultas de leitura e agregações usadas pela API |
| `serializers.py` | Formato de entrada e saída da API, com validação |
| `filters.py` | Filtros da API (`django-filter`) |
| `views.py` / `urls.py` | Endpoints, somente leitura |
| `tests/` | Testes do app |

O ETL fica em `apps/ingestao/`: uma pasta `fontes/` com um módulo por fonte
(extração → transformação → carga) e o comando `manage.py ingerir`.

A regra é: **views finas**, sem lógica de negócio; agregações nos `selectors`;
regras de carga no ETL.

### Outras decisões

- **Modelo de usuário próprio** (`core.Usuario`), criado antes da primeira
  migration dos dados, como recomenda a documentação do Django. Hoje é
  idêntico ao padrão e é usado só pelo admin.
- **API versionada** no caminho: `/api/v1/`.
- **Sem *signals*:** os efeitos colaterais ficam explícitos no código que os
  causa, o que facilita a leitura e os testes.

## Alternativas consideradas

- **Um único app com tudo:** mais simples no começo, mas mistura
  responsabilidades e dificulta a expansão (ex.: incluir uma fonte nova).
- **Apps por fonte de dados (`ibge`, `inep`):** acopla a organização do código
  a quem publica o dado, e não ao que ele significa. Um indicador novo do
  IBGE sobre educação ficaria no lugar errado.
- **Lógica nas views ou nos serializers:** comum em projetos pequenos, mas
  torna as agregações difíceis de testar e reutilizar.
- **Settings únicos com condicionais (`if DEBUG:`):** espalha as diferenças
  entre ambientes pelo arquivo; arquivos separados deixam claro o que muda.

## Consequências

- Incluir uma fonte nova significa: um model no app do domínio, um módulo em
  `ingestao/fontes/` e, se necessário, um endpoint, sem mexer no resto.
- A criação do modelo de usuário próprio exigiu recriar o banco de
  desenvolvimento, que ainda não tinha dados.
- Mais arquivos por app; em troca, cada arquivo tem um papel único e previsível.
