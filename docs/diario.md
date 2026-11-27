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

---

## Etapa 2 – Exploração dos dados

**Feito**

- Extração dos links de referência do enunciado (os links não vinham no texto
  do PDF, apenas os rótulos). As fontes sugeridas são as páginas de microdados
  do INEP e de downloads do IBGE; os dashboards de exemplo foram analisados e
  seus padrões registrados no [planejamento](planejamento.md#referências-do-enunciado).
- Script [`exploracao/baixar_fontes.py`](../exploracao/baixar_fontes.py): baixa
  todas as fontes para `data/raw/` (cerca de 750 MB), com novas tentativas em
  caso de falha.
- Script [`exploracao/analisar_fontes.py`](../exploracao/analisar_fontes.py):
  relatório reproduzível com estrutura, problemas de qualidade e teste das
  perguntas do dashboard.
- Documentação completa das fontes, problemas, tratamentos e conclusões em
  [dados.md](dados.md).
- Dependências de dados adicionadas ao `requirements.txt` (pandas, openpyxl,
  requests, certifi).

**Problemas encontrados e como foram resolvidos**

- **Download do INEP falhando por certificado.** O servidor do INEP não envia o
  certificado intermediário. Em vez de desligar a verificação de HTTPS, o
  intermediário foi obtido do endereço oficial, validado com `openssl verify` e
  somado às autoridades padrão ([ADR 005](decisoes/005-certificado-intermediario-inep.md)).
- **Conexões derrubadas pelo servidor do INEP.** Resolvido com novas tentativas
  automáticas; o ETL terá o mesmo mecanismo.
- **Dados mais novos que o previsto.** O planejamento partia do IDEB 2023, mas
  a verificação mostrou que o IDEB 2025 e o Censo Escolar 2025 já estavam
  publicados. Os dados mais recentes foram adotados.
- **Censo Escolar 2025 mudou de formato** (tabelas separadas por tema em vez de
  um arquivo único). Verificado que as tabelas se ligam pelo código da escola
  sem inconsistências e que as colunas necessárias existem em todos os anos.
- **Muitos formatos de "dado ausente" e números como texto no IDEB** (`-`,
  `ND`, `ND*`, `ND***`, `200,40`, `195,00*`). O significado de cada um foi
  obtido das notas de rodapé das próprias planilhas.
- **Média dos municípios × valor oficial.** Para não apresentar médias simples
  como se fossem o IDEB de uma UF, foram incluídos os arquivos oficiais por
  região/UF e Brasil, que trazem ainda as redes privada e total.

**Decisões**

- [ADR 004](decisoes/004-fontes-e-recortes-dos-dados.md): fontes, abrangência
  nacional, IDEB 2005–2025, Censo Escolar 2021–2025, sem interpolação e com
  valores oficiais para agregados.
- [ADR 005](decisoes/005-certificado-intermediario-inep.md): certificado
  intermediário do INEP.
- Os scripts de exploração ficam separados do ETL: servem para investigar; a
  ingestão definitiva será escrita na etapa 4.

**Principais conclusões dos dados** (detalhes em [dados.md](dados.md#perguntas-que-os-dados-respondem))

- O IDEB dos anos iniciais subiu de 3,6 (2005) para 6,2 (2025), com queda em 2021.
- A qualidade cai ao longo da trajetória: 6,2 → 5,1 → 4,5 (2025).
- Só 30% dos municípios atingiram a meta de 2021 nos anos iniciais.
- O PIB per capita tem associação fraca com o IDEB (r = 0,27).
- Só 42,5% das escolas públicas têm internet para alunos (31,5% em 2021).
- As matrículas caíram de 47,4 milhões (2022) para 46,0 milhões (2025).

**Revisão da etapa** (antes do commit)

- **Contagem de variações atípicas corrigida.** A primeira versão contava 123
  "municípios e redes" com variação de 2 pontos ou mais no IDEB, mas o mesmo
  município entrava duas vezes (redes Municipal e Pública, quase sempre com o
  mesmo valor). Considerando só a rede Pública, são 53 municípios.
- **Totais validados com os números oficiais.** As matrículas calculadas a
  partir dos microdados conferem com as divulgadas pelo INEP de 2021 a 2025.
  A verificação revelou o critério oficial de contagem de escolas (em
  atividade **e** com matrícula), adotado pela plataforma; ver
  [dados.md](dados.md#inep--microdados-do-censo-escolar).
- **Pasta de dados configurável (`DATA_DIR`).** Os arquivos baixados (cerca de
  750 MB) ficavam dentro da pasta do projeto, sincronizada pelo OneDrive. A
  pasta de dados passou a ser configurável pelo `.env`, com `data/` do
  repositório como padrão, e foi apontada para fora do OneDrive nesta máquina.
  O Django também lê essa configuração, para o ETL da etapa 4 usar o mesmo lugar.

---

## Etapa 3 – Modelagem

### Parte 1: arquitetura do backend (antes dos models)

Antes de criar as tabelas, a estrutura do backend foi reorganizada no
formato de um projeto em produção (configurações por ambiente, apps por
domínio, camadas) e revisada do ponto de vista de segurança, com a checklist
de implantação do Django. O backend ainda era só o projeto gerado pelo
`startproject`.

**Feito**

- Configurações separadas por ambiente (`config/settings/`: `base`,
  `development`, `test`, `production`); `manage.py` usa desenvolvimento e
  `wsgi`/`asgi` usam produção ([ADR 006](decisoes/006-arquitetura-do-backend.md)).
- Pasta `apps/` com cinco apps por domínio: `core`, `territorios`, `educacao`,
  `socioeconomico` e `ingestao`.
- Modelo de usuário próprio (`core.Usuario`) e modelo base com datas de
  criação e atualização (`core.ModeloComDatas`).
- Segurança ([ADR 007](decisoes/007-seguranca.md)): cabeçalhos de segurança,
  Content Security Policy nativa do Django 6, HTTPS/HSTS/cookies seguros em
  produção, senha mínima de 12 caracteres e logs de segurança.
- Testes, qualidade e CI ([ADR 008](decisoes/008-testes-qualidade-e-ci.md)):
  pytest + pytest-django no PostgreSQL, cobertura, Ruff e GitHub Actions.
- Primeiros testes: modelo de usuário e configurações de segurança.

**Verificações**

- `check --deploy` (produção): antes, **1 erro e 4 alertas** (HTTPS, HSTS,
  cookies, e-mail); depois, **nenhum**.
- Testes: 7 passando, 95% de cobertura.
- Ruff: nenhum problema (2 imports reordenados e 4 arquivos formatados
  automaticamente na primeira execução).

**Problemas encontrados e como foram resolvidos**

- **Modelo de usuário próprio exige banco novo.** As tabelas padrão de
  autenticação já tinham sido criadas na etapa 1. Como o banco não tinha
  nenhum dado (verificado antes), ele foi recriado
  (`docker compose down -v` e `up`).
- **`DJANGO_ALLOWED_HOSTS` não era obrigatório em produção, ao contrário do
  que dizia o comentário.** O `base.py` define um valor padrão para a
  variável, e o `production.py` o herdava em silêncio. Confirmado com um teste
  isolado do `django-environ` e corrigido: em produção, sem a variável, o
  projeto não sobe. Um teste automatizado garante isso.
- **Aviso de e-mail no `check --deploy`.** O Django considera os backends de
  e-mail "console" e "dummy" próprios de desenvolvimento. Em vez de silenciar
  o aviso, produção usa o backend SMTP padrão, que nunca é acionado porque a
  aplicação não envia e-mails.
- **Acentos corrompidos em arquivos gerados pelo PowerShell.** O Windows
  PowerShell 5.1 interpretou os acentos do próprio script em outra
  codificação. Os arquivos afetados foram reescritos em UTF-8.

**Decisões**

- As práticas que **não** se aplicam foram registradas com o motivo (login de
  usuários, permissões por papel, upload de arquivos, *signals*): a plataforma
  é pública e só de leitura.
- `DJANGO_DEBUG` deixou de existir: cada ambiente define o próprio `DEBUG`.

**Primeira execução do CI: falha na checagem de segurança**

O primeiro Pull Request da etapa disparou o CI, que falhou no passo
"Checagem de segurança para produção":

![Falha do CI: SECRET_KEY com menos de 50 caracteres](imagens/ci-falha-secret-key-curta.png)

- **Causa:** o arquivo do CI definia uma `DJANGO_SECRET_KEY` fixa de 44
  caracteres. O Django exige pelo menos 50 caracteres aleatórios e emitiu o
  alerta `security.W009`; como o passo roda com `--fail-level WARNING`, o
  alerta virou falha.
- **Por que não apareceu antes:** a simulação local do CI usou a chave do
  `.env` da máquina, que é longa e aleatória. O ambiente do GitHub era
  diferente.
- **Correção:** o CI passou a **gerar uma chave aleatória a cada execução**
  (`secrets.token_urlsafe(50)`, 67 caracteres), no primeiro passo. Assim,
  nenhuma chave fica escrita no repositório, e a checagem vale para o CI como
  valeria em produção. A falha foi reproduzida localmente com a chave antiga e
  a correção, validada com uma chave gerada.
- **Lição:** a checagem cumpriu seu papel ao barrar uma chave fraca. E simular
  o CI localmente não substitui rodá-lo de verdade, porque as variáveis de
  ambiente podem ser diferentes.

Depois da correção, o CI passou em todos os passos:

![CI aprovado após a correção](imagens/ci-sucesso-apos-correcao.png)

### Parte 2: models, restrições e diagrama

**Feito**

- Models dos quatro domínios ([modelagem.md](modelagem.md), com o diagrama,
  e [ADR 009](decisoes/009-modelagem-do-banco.md)):
  - territórios: `Regiao`, `UF`, `Municipio` (código IBGE como chave) e
    `ContornoMunicipio` (GeoJSON, tabela 1 para 1);
  - educação: `IdebMunicipal` e `IdebOficial` sobre uma base abstrata comum;
    `Escola`, `CensoEscola` e `ResumoCensoMunicipio`;
  - socioeconômico: `PopulacaoMunicipio` e `PibMunicipio`;
  - ingestão: `ExecucaoIngestao`.
- Mais de 60 restrições no PostgreSQL (unicidade e `CHECK`), conferidas
  diretamente no catálogo do banco depois da migration.
- Consultas reutilizáveis em `querysets.py` (ex.: `com_uf()`, `rede_publica()`).
- Admin **somente leitura** para inspecionar os dados (os dados só entram pelo
  ETL).
- Testes: cada restrição tem um teste que tenta gravar um dado inválido e
  confirma a recusa; as telas do admin abrem e não permitem criar dados.
  Total: 75 testes, 95% de cobertura.

**Problemas encontrados e como foram resolvidos**

- **As opções (`choices`) do Django não viram restrição no banco.** Na
  conferência das restrições criadas, ficou claro que o banco aceitaria, por
  exemplo, `rede = 'XYZ'`. Foram adicionadas restrições `CHECK` com a lista de
  valores de cada categoria. Como as migrations ainda não tinham sido
  commitadas, foram regeradas do zero em vez de criar uma segunda migration.
- **Unicidade com valores nulos.** No `IdebOficial`, a linha do Brasil tem
  região e UF nulas. Por padrão, o PostgreSQL considera dois nulos diferentes,
  e o Brasil poderia ser inserido duas vezes. Resolvido com
  `nulls_distinct=False` (`NULLS NOT DISTINCT`), com um teste específico.
- **Um teste passava pelo motivo errado.** O teste "rede inválida" usava o
  valor `"INEXISTENTE"`, com 11 caracteres, e o banco o recusava por ser longo
  demais (`DataError`), antes de chegar à restrição que se queria testar. O
  valor foi trocado por `"XYZ"`, que cabe na coluna, para que o teste exercite
  de fato a regra.
- **Estimativa errada na documentação.** A primeira versão do
  [modelagem.md](modelagem.md) dizia que a tabela de resumo do Censo teria
  cerca de 30 mil linhas; a conta correta é cerca de 28 mil **por ano**
  (5.570 municípios × até 6 redes), ou 140 mil nos cinco anos. Corrigido antes
  do commit.

---

## Etapa 4 – ETL

Branch `feat/etl`. O processo completo está em [etl.md](etl.md) e as
decisões, no [ADR 010](decisoes/010-arquitetura-do-etl.md).

**Feito**

- Estrutura do ETL em `backend/apps/ingestao/`: catálogo das fontes,
  download com novas tentativas, transformações como funções puras, carga
  idempotente, estrutura comum dos pipelines e o comando `manage.py ingerir`.
- Sete pipelines: localidades, malhas, população, PIB, IDEB municipal, IDEB
  oficial e Censo Escolar.
- Validações com descarte por motivo e arquivo de descartes; limite de
  qualidade (5% de descartes inesperados interrompe a carga antes de gravar).
- Registro de cada execução em `ExecucaoIngestao` (nova situação "Sem
  alterações" e contagem de linhas removidas, migration `0002`) e log em
  arquivo com rotação (`logs/ingestao.log`).
- Primeira carga completa: cerca de 1,85 milhão de linhas gravadas.
- 56 testes do ETL, sem acesso à internet; 127 testes no total.

**Revisão contra boas práticas de pipelines de dados**

O ETL foi revisado item a item: idempotência, checagens de
qualidade (faixa, unicidade, integridade referencial), regras de negócio,
novas tentativas com espera crescente, registros rejeitados salvos, métricas
por execução e testes já estavam atendidos. Faltava o **alerta de taxa de
erro alta**: foi implementado como o limite de 5% de descartes inesperados,
que interrompe a carga. Práticas que não se aplicam (data warehouse,
CDC, alertas por Slack) estão justificados no ADR 010.

**Problemas encontrados e como foram resolvidos**

- **Coluna com nome errado na planilha oficial do INEP.** A primeira carga
  do IDEB oficial falhou com `'DataFrame' object has no attribute 'str'`. A
  mensagem ficou registrada na execução, o que levou direto à causa: na aba
  dos anos iniciais por UF, a coluna `VL_INDICADOR_REND_2023` aparece duas
  vezes. A hipótese de que a segunda é o rendimento de 2025 foi **verificada
  pela fórmula do IDEB** antes de qualquer correção (ela fecha o IDEB de 2025
  em 100% das linhas e o de 2023 em só 49%). A leitura passou a corrigir
  nomes repetidos pelo ano do bloco de colunas, registrando a correção; se
  não for possível corrigir, a leitura falha.
- **Nova regra de qualidade a partir desse caso.** A fórmula
  "IDEB = nota média × rendimento" virou uma validação permanente. Antes, foi
  medida na base municipal: 320.415 de 320.422 linhas batem exatamente e as
  outras 7 diferem em 0,1 (arredondamento), o que definiu a tolerância.
- **4.259 escolas de 2022 descartadas por infraestrutura em branco.**
  Investigado antes de aceitar: todas sem nenhuma matrícula (escolas só de
  atividade complementar). Os totais de matrículas carregados batem com os
  oficiais nos cinco anos, com diferença zero.
- **PIB negativo.** Guamaré (RN), 2012: −R$ 19 milhões, valor oficial do IBGE.
  Mantido fora do banco (a restrição exige PIB positivo), com a decisão
  documentada em [etl.md](etl.md#resultado-da-carga).
- **Scripts de várias linhas no `manage.py shell` pelo PowerShell.** O
  PowerShell não repassou o script corretamente; os scripts de investigação
  passaram a ser executados a partir de um arquivo
  (`shell -c "exec(open(...).read())"`).
- **`argparse` com lista opcional e `choices`.** A validação nativa não lida
  bem com a lista vazia; as fontes passaram a ser validadas manualmente, com
  uma mensagem que lista as opções.

**Verificações com os dados reais**

- Matrículas carregadas = números oficiais do INEP em 2021–2025 (diferença 0).
- Total de escolas de 2025 = 178.766 (oficial).
- Idempotência: segunda execução sem mudanças é pulada; com `--forcar`,
  nenhuma inserção nem remoção; Censo 2025 recarregado: 0 inseridas,
  387.169 atualizadas, 0 removidas.

---

## Etapa 5 – API REST

Branch `feat/api`. Endpoints, exemplos, erros e desempenho em [api.md](api.md);
decisões no [ADR 011](decisoes/011-api.md).

**Feito**

- API somente leitura em `/api/v1/` com Django REST Framework, nas camadas
  do [ADR 006](decisoes/006-arquitetura-do-backend.md): ViewSets, serializers,
  `django-filter`, consultas em `selectors.py`, `select_related` contra
  consultas por linha.
- Endpoints de recurso (territórios, IDEB municipal e oficial, Censo, escolas,
  população, PIB com per capita, execuções do ETL, status) e de agregação
  (ranking, totais do Censo, resumo, tabela analítica, ficha do município).
- Novo app `indicadores` para as consultas que cruzam domínios.
- Tabela analítica com o **IDEB esperado pela riqueza** (reta sobre todos os
  municípios: IDEB × ln(PIB per capita)), variação atípica, meta de 2021 e
  trajetória entre etapas: a base dos insights do dashboard.
- Formato único de erro, paginação em português, validação de todos os
  parâmetros (inclusive regras de negócio, como "IDEB só em anos ímpares").
- Segurança: somente GET, sem autenticação nem sessão, limite de requisições,
  CORS restrito ao dashboard, CSP própria só na página de documentação.
- Documentação OpenAPI (Swagger e Redoc) gerada do código; o CI passou a
  validar o esquema sem avisos.
- Cache das respostas pesadas no PostgreSQL, limpo pelo ETL ao carregar dados.
- 47 testes de API; 174 testes no total, 87% de cobertura.

**Verificações com os dados reais**

- Todos os endpoints respondem; listagens em 30–50 ms; tabela analítica em
  820 ms na primeira chamada e 54 ms com cache.
- Os números da API conferem com a exploração da etapa 2: IDEB oficial de PE
  (5,8), ranking de PE (Custódia 8,4), correlação PIB × IDEB (r = 0,27),
  internet nas escolas públicas (31,5% → 42,5%), matrículas e escolas oficiais
  de 2025.
- Erros (400, 404, 405), cabeçalhos de segurança, CORS e CSP conferidos com
  requisições reais.

**Problemas encontrados e como foram resolvidos**

- **Ensino médio sumia do resumo das UFs.** O INEP não publica a rede
  "Pública" do ensino médio por UF (só Estadual, Privada e Total). O resumo
  passou a usar a rede estadual quando a pública não existe, informando a rede
  na resposta para o dashboard rotular corretamente.
- **Rota inexistente em `/api/` devolvia HTML em desenvolvimento.** O
  `handler404` do Django só vale com `DEBUG` desligado. Uma rota final captura
  qualquer endereço desconhecido em `/api/` e responde JSON em qualquer
  ambiente.
- **Cache em memória não serviria.** Ele é separado por processo, e o comando
  do ETL não conseguiria limpar o cache do servidor. Trocado por cache numa
  tabela do PostgreSQL.
- **Conflito de nomes no esquema OpenAPI**, apontado pela validação estrita
  (`--fail-on-warn`): dois endpoints com o mesmo identificador automático.
  Resolvido com identificadores explícitos.
- **Códigos IBGE errados num exemplo da documentação.** No primeiro rascunho
  do `api.md`, os códigos dos municípios do ranking não tinham sido
  conferidos; na comparação com a API real, estavam errados e foram
  corrigidos. Os exemplos da documentação passaram a ser copiados de
  respostas reais.
- **Percentual de internet em 2022: 35,4% na API, 35,5% na exploração.** A
  exploração contou todas as escolas públicas ativas; a API segue o critério
  oficial (escolas ativas **com matrícula**). A diferença é esperada.

---

## Etapa 6 – Dashboard

Branch `feat/dashboard`.

### Identidade visual

Antes de qualquer tela, foi definida a identidade da plataforma
([identidade-visual.md](identidade-visual.md)).

**Feito**

- **Nome:** *Alvor*, a primeira claridade da manhã. Outros nomes foram
  descartados por já serem muito usados por aplicativos ou por soarem pouco
  profissionais.
- **Logo:** sol nascendo no horizonte, com arcos em forma de curvas de nível
  e a estrela da manhã. Sete arquivos SVG em `docs/marca/`: logo para fundo
  claro e escuro, versão de uma cor, símbolo, ícone de aplicativo e um favicon
  simplificado, que troca de cor quando o navegador está no modo escuro.
- **Paleta:** interface neutra (grafite e off-white, modos claro e escuro),
  âmbar como cor da marca e cores de gráfico com função fixa: categórica para
  as etapas de ensino, sequencial para o mapa e divergente para "abaixo ou
  acima do esperado".
- **Tipografia:** Manrope nos títulos e no logo; Inter no texto e nos números.

**Verificações**

- Contraste de todas as cores de texto com o fundo calculado pela fórmula da
  WCAG: de 5,2:1 a 16,1:1 (mínimo exigido: 4,5:1).
- Cores dos gráficos verificadas com um validador que simula protanopia e
  deuteranopia: as três etapas continuam distinguíveis entre si nos dois
  modos.

**Problemas encontrados e como foram resolvidos**

- **A palavra do logo dependia da fonte instalada.** Um SVG com texto é
  desenhado com a fonte disponível na máquina de quem abre; sem a Manrope, o
  logo mudaria de forma. As letras foram convertidas em contornos a partir do
  arquivo oficial da fonte.
- **O símbolo completo não funciona como favicon.** Em 16 px, os arcos finos
  e a estrela viram ruído. Foi desenhada uma versão simplificada só para
  tamanhos pequenos.

