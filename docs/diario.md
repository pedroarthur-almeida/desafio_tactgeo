# Diário de desenvolvimento

Registro de cada etapa: o que foi feito, problemas encontrados e decisões
tomadas. As decisões de maior impacto têm um registro próprio em
[decisoes/](decisoes/README.md).

---

## Etapa 0 – Preparação

**Feito**

- Leitura do enunciado e montagem do [planejamento](planejamento.md), com uma
  checklist que liga cada requisito à etapa que o atende.
- Teste das fontes de dados candidatas antes de escolhê-las:
  - APIs do IBGE (Localidades, SIDRA e Malhas): respondem em JSON/GeoJSON.
  - Arquivos do IDEB no INEP: disponíveis (cerca de 53 MB nos três arquivos).
  - Sinopse Estatística do Censo Escolar: os primeiros links testados
    retornaram 404. Os endereços corretos foram encontrados na página de
    dados abertos do INEP (o padrão de nome muda a partir de 2023:
    `sinopses_estatisticas_...` passou a `sinopse_estatistica_...`).
  - Microdados do Censo Escolar: disponíveis (cerca de 34 MB por ano), menores
    que a Sinopse (cerca de 145 MB) e em CSV, mais simples de processar que as
    planilhas da Sinopse.
- Criação do repositório Git e do `.gitignore`.
- Instalação do Docker Desktop.

**Decisões**

- Dados de todo o Brasil, com Pernambuco como seleção inicial do dashboard.
- Arquivos baixados das fontes não são versionados (`data/raw/` e
  `data/processed/` estão no `.gitignore`); são obtidos por script.

---

## Etapa 1 – Fundação

**Feito**

- Estrutura de pastas do repositório (`backend/`, `data/`, `docs/`).
- `docker-compose.yml` com o serviço `db` (PostgreSQL 18), com *healthcheck* e
  volume nomeado para persistir os dados.
- Projeto Django (`backend/config`) criado e configurado:
  - todas as configurações sensíveis lidas de variáveis de ambiente
    (`django-environ`), com o `.env` na raiz do repositório;
  - `SECRET_KEY` sem valor padrão (o projeto não sobe sem ela);
  - `DEBUG` desligado por padrão;
  - banco PostgreSQL com reaproveitamento de conexões;
  - idioma `pt-br` e fuso `America/Recife`;
  - logs no console com formato padronizado.
- `.env.example` documentando todas as variáveis.
- `requirements.txt` com versões fixas.
- Verificação: `manage.py check` sem problemas, `migrate` aplicado com sucesso
  e conexão confirmada com o PostgreSQL 18.7 do container.

**Decisões**

- [ADR 001](decisoes/001-stack.md): Django + DRF no backend, React no frontend.
- [ADR 002](decisoes/002-postgresql-com-docker.md): PostgreSQL como único
  banco, inclusive nos testes, rodando em Docker.
- [ADR 003](decisoes/003-configuracao-por-variaveis-de-ambiente.md):
  configuração por variáveis de ambiente.
- Nesta etapa o Docker roda **apenas o banco**; o Django roda na máquina.
  Backend e frontend vão para containers na etapa 7.

**Observações**

- O projeto fica em uma pasta sincronizada pelo OneDrive. Para não sincronizar
  milhares de arquivos de dependências, o ambiente virtual Python do
  desenvolvimento local foi criado fora da pasta do projeto. Isso não afeta o
  repositório: o README orienta a criar o ambiente virtual onde a pessoa
  preferir.
- O Django 6.1 trouxe a configuração `MAILERS`, que substitui
  `EMAIL_BACKEND`. Ela foi mantida como gerada pelo `startproject`.
