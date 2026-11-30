# ADR 013: Docker completo e atualização automática dos dados

## Contexto

Até aqui, o banco e o dashboard rodavam em containers, e o backend na máquina,
com uma venv. Quem clonasse o projeto precisava de Python e de um passo a passo
manual. As fontes também só eram atualizadas quando alguém rodava o `ingerir`.

## Decisão

- Imagem própria do backend (`backend/Dockerfile`, Python 3.14 slim, usuário
  sem privilégios). A mesma imagem serve dois serviços:
  - `backend`: aplica as migrations, cria a tabela de cache e sobe a API;
  - `agendador`: roda `manage.py agendar_ingestao`.
- `docker compose up -d --wait` sobe banco, API, dashboard e agendador, com
  healthchecks e ordem de subida (o agendador espera a API, para as migrations
  não rodarem em paralelo).
- Arquivos baixados e logs em volumes do Docker; código do backend montado
  no container, com recarga ao editar. O dashboard passou depois a rodar o
  build de produção ([ADR 014](014-desempenho-e-abas-do-dashboard.md)).
- Atualização mensal (dia 1, às 3h, configurável) com
  `ingerir --todas --atualizar-arquivos`. Um comando Django espera o próximo
  horário e chama o `ingerir`; uma falha fica no log e no histórico de
  execuções e não derruba o agendador.
- Carga inicial no `up`: ao iniciar, o agendador confere se alguma fonte
  nunca foi carregada com sucesso e, se faltar, roda `ingerir --todas`,
  reaproveitando os arquivos já baixados. Com os dados completos, reiniciar
  não baixa nada. `CARGA_AUTOMATICA=0` no `.env` desliga.
- O agendador roda cada carga num processo à parte (`manage.py ingerir`),
  e não dentro dele mesmo: o Censo chega a 1,3 GB no pico, e o Python não
  devolve ao sistema toda a memória que o pandas usou. Num processo separado,
  ela volta ao sistema quando a carga termina, em vez de ficar presa ao
  agendador, parado, até o mês seguinte.
- Uma carga de cada vez: o `ingerir` toma uma trava no PostgreSQL (advisory
  lock de sessão) e recusa rodar se outra carga estiver em andamento. Se o
  processo morrer, a conexão fecha e o banco solta a trava.
- No CI, um job monta a imagem, sobe banco e API com o `.env.example` e
  confere se a API responde.

## Justificativa

- O ETL já compara o hash de cada fonte e pula as que não mudaram: rodar todo
  mês é seguro e, sem novidades, não altera o banco. O Censo Escolar sai uma
  vez por ano e o IDEB a cada dois; mensal basta e evita baixar 750 MB toda
  semana.
- Um comando Django agendador, em vez de `cron` no container: usa as mesmas
  configurações e o mesmo log do resto do backend, é testável e não depende
  de as variáveis de ambiente chegarem ao processo do `cron`.
- Sem a carga no `up`, o projeto precisava de um terceiro comando, fácil de
  esquecer: quem abria o dashboard antes dele via telas vazias. Com ela, um
  `docker compose up` basta, e o dashboard mostra o progresso até os dados
  ficarem completos.
- A trava fica no banco, que todos os processos já usam: um arquivo de trava
  não funcionaria entre containers, e uma trava esquecida por um processo
  morto exigiria limpeza à mão.
- Volumes para dados e logs funcionam com qualquer usuário da máquina; uma
  pasta montada criada pelo Docker no Linux pertence ao root, e o usuário do
  container não conseguiria escrever nela.
- O servidor de desenvolvimento do Django é suficiente para avaliar o
  projeto localmente; as configurações de produção existem
  (`config.settings.production`) e são checadas no CI.

## Alternativas descartadas

- `cron` ou `supercronic` no container: mais uma ferramenta e variáveis de
  ambiente a repassar.
- Celery com Redis: dois serviços a mais para uma tarefa mensal.
- GitHub Actions agendado: o banco é local; a ação não teria onde carregar os
  dados.
- Gunicorn com `collectstatic` no compose: faz sentido num ambiente
  publicado, fora do escopo.
- Carga inicial no container da API, antes do servidor subir: o `up --wait`
  ficaria preso durante toda a carga, e o dashboard não abriria para mostrar o
  progresso.

## Consequências

- Para rodar o projeto basta o Docker; a venv continua possível para rodar os
  testes do backend fora dele.
- Uma edição nova do IDEB ou do Censo (outro ano) ainda exige incluir os
  arquivos no catálogo do ETL; o agendador atualiza as edições já cadastradas
  e as fontes do IBGE.
- O agendador fica parado a maior parte do tempo; o custo é um processo
  Python ocioso.
