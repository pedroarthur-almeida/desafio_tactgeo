# Diário de desenvolvimento

Anotações do que fiz, na ordem em que fiz, e dos problemas que apareceram no
caminho.
As decisões com mais impacto têm um registro próprio em
[decisoes/](decisoes/README.md); aqui fica o contexto de como cheguei nelas.

## Escolha das fontes

Antes de escolher as fontes, testei cada uma. As APIs do IBGE (Localidades,
SIDRA e Malhas) responderam sem surpresas. No INEP, os arquivos do IDEB
estavam disponíveis, mas os primeiros links da Sinopse Estatística do Censo
Escolar deram 404: o padrão do nome do arquivo muda a partir de 2023
(`sinopses_estatisticas_...` passou a `sinopse_estatistica_...`). Acabei
optando pelos microdados do Censo, que são CSV, têm o mesmo conteúdo e são
bem menores que as planilhas da Sinopse (34 MB contra 145 MB por ano).

Decidi trabalhar com o Brasil inteiro, abrindo o dashboard em Pernambuco, e
não versionar os arquivos baixados: eles são obtidos por script.

## Estrutura inicial

Montei a estrutura do repositório, o `docker-compose.yml` com o PostgreSQL 18
e o projeto Django lendo toda a configuração de variáveis de ambiente
([ADR 003](decisoes/003-configuracao-por-variaveis-de-ambiente.md)). A
`SECRET_KEY` não tem valor padrão, então o projeto não sobe sem ela, e o
`DEBUG` começa desligado.

Por enquanto o Docker roda só o banco; o Django roda na máquina. Backend e
frontend vão para containers mais adiante.

Como o projeto está numa pasta sincronizada pelo OneDrive, criei o ambiente
virtual fora dela, para não sincronizar milhares de arquivos de
dependências. Isso não muda nada no repositório.

## Exploração dos dados

Escrevi dois scripts em `exploracao/`: um baixa todas as fontes (cerca de
750 MB) e o outro gera um relatório com a estrutura de cada arquivo, os
problemas de qualidade e um teste das perguntas que eu queria responder no
dashboard. O resultado está em [dados.md](dados.md).

O primeiro problema foi o download do INEP falhar por certificado. O servidor
não envia o certificado intermediário da cadeia; o navegador busca esse
certificado sozinho, o Python não. Em vez de desligar a verificação de HTTPS,
baixei o intermediário do endereço oficial, conferi a assinatura com
`openssl verify` e somei às autoridades padrão
([ADR 005](decisoes/005-certificado-intermediario-inep.md)). O servidor também
derruba conexões de vez em quando, o que resolvi com novas tentativas.

Também descobri que os dados eram mais novos do que eu tinha planejado: o
IDEB 2025 e o Censo Escolar 2025 já estavam publicados, então passei a usar
os dois. O Censo 2025 veio num formato diferente (tabelas separadas por tema
em vez de um arquivo único), e o ETL precisaria ler os dois formatos.

As planilhas do IDEB representam dado ausente de vários jeitos (`-`, `ND`,
`ND*`, `ND***`) e trazem números como texto (`200,40`, `195,00*`). O
significado de cada marcador está nas notas de rodapé das próprias planilhas,
e guardar o motivo da ausência passou a fazer parte do modelo.

Dois erros meus apareceram na revisão antes do commit. A primeira contagem de
"variações atípicas" do IDEB dava 123 municípios, mas contava o mesmo
município duas vezes (redes municipal e pública quase sempre têm o mesmo
valor); o número certo é 53. E, ao conferir as matrículas com os números
oficiais do INEP, entendi o critério oficial de contagem de escolas: só
entram as que estão em atividade e têm matrícula.

## Arquitetura do backend e modelagem

O backend ainda era o projeto gerado pelo `startproject`. Antes de criar as
tabelas, separei as configurações por ambiente, organizei os apps por domínio
e defini as camadas de cada app
([ADR 006](decisoes/006-arquitetura-do-backend.md)). Também revisei a
segurança com a checklist de implantação do Django
([ADR 007](decisoes/007-seguranca.md)) e configurei pytest, Ruff e o CI no
GitHub Actions ([ADR 008](decisoes/008-testes-qualidade-e-ci.md)).

O `check --deploy` encontrou um problema real: o `DJANGO_ALLOWED_HOSTS` não
era obrigatório em produção, ao contrário do que dizia o comentário no
código, porque o `production.py` herdava em silêncio o valor padrão do
`base.py`. Hoje, em produção, o projeto não sobe sem a variável, e um teste
garante isso.

O primeiro PR quebrou o CI na checagem de segurança:

![Falha do CI: SECRET_KEY com menos de 50 caracteres](imagens/ci-falha-secret-key-curta.png)

A `DJANGO_SECRET_KEY` fixa que eu tinha colocado no arquivo do CI tinha 44
caracteres, e o Django exige pelo menos 50. Localmente não aparecia porque a
minha máquina usa a chave do `.env`. Troquei a chave fixa por uma gerada a
cada execução (`secrets.token_urlsafe(50)`), o que também tira qualquer chave
do repositório:

![CI aprovado após a correção](imagens/ci-sucesso-apos-correcao.png)

Na modelagem ([modelagem.md](modelagem.md),
[ADR 009](decisoes/009-modelagem-do-banco.md)), descobri que as `choices` do
Django não viram restrição no banco: o PostgreSQL aceitaria
`rede = 'XYZ'`. Adicionei restrições `CHECK` com os valores válidos de cada
categoria e, como as migrations ainda não tinham sido commitadas, gerei tudo
de novo em vez de empilhar uma segunda migration.

Outro detalhe foi a unicidade com valores nulos. No IDEB oficial, a linha do
Brasil tem região e UF nulas, e o PostgreSQL considera dois nulos diferentes,
então o Brasil poderia entrar duas vezes. Resolvi com `NULLS NOT DISTINCT`.

Um teste passava pelo motivo errado: o de "rede inválida" usava o valor
`INEXISTENTE`, longo demais para a coluna, e o banco recusava por tamanho
antes de chegar à regra que eu queria testar. Troquei por `XYZ`.

## ETL

O ETL ficou em `backend/apps/ingestao/`, com um pipeline por fonte sobre uma
estrutura comum, transformações como funções puras e carga idempotente
([etl.md](etl.md), [ADR 010](decisoes/010-arquitetura-do-etl.md)). A primeira
carga completa gravou cerca de 1,85 milhão de linhas.

A carga do IDEB oficial falhou com `'DataFrame' object has no attribute
'str'`. A mensagem ficou registrada na execução e levou direto à causa: na
planilha de UFs, a coluna `VL_INDICADOR_REND_2023` aparece duas vezes, e a
segunda é, na verdade, o rendimento de 2025. Antes de corrigir, confirmei pela
fórmula do IDEB (nota média × rendimento): com a segunda coluna, o IDEB de
2025 fecha em todas as linhas; com o rendimento de 2023, em menos da metade.
O ETL agora corrige nomes repetidos pelo ano do bloco de colunas e registra a
correção; se não conseguir corrigir, falha.

Esse caso virou uma regra de qualidade permanente: toda linha do IDEB precisa
respeitar a fórmula, com tolerância de 0,1 (medida na base municipal, onde só
7 de 320 mil linhas diferem, por arredondamento).

Na carga do Censo, 4.259 escolas de 2022 vieram com toda a infraestrutura em
branco. Antes de aceitar o descarte, conferi que nenhuma tinha matrícula: são
escolas só de atividade complementar, e os totais de matrículas continuam
iguais aos oficiais. Também apareceu um PIB negativo publicado pelo IBGE
(Guamaré, RN, 2012), que ficou fora do banco com o motivo registrado.

## API

A API é somente leitura, em `/api/v1/`, com Django REST Framework
([api.md](api.md), [ADR 011](decisoes/011-api.md)). Além dos endpoints de
cada tabela, criei endpoints de agregação para o dashboard e um app
`indicadores` para as consultas que cruzam domínios. É lá que fica o cálculo
do "IDEB esperado": uma reta entre o IDEB e o logaritmo do PIB per capita,
ajustada sobre todos os municípios do país.

Alguns problemas do caminho:

- O ensino médio sumia do resumo das UFs, porque o INEP não publica a rede
  pública do ensino médio por UF, só a estadual, a privada e o total. O
  resumo passou a usar a rede estadual nesse caso e a informar a rede na
  resposta.
- Uma rota inexistente em `/api/` devolvia HTML em desenvolvimento, porque o
  `handler404` só vale com `DEBUG` desligado. Uma rota final captura qualquer
  endereço desconhecido da API e responde JSON.
- Comecei com cache em memória, mas ele fica preso a cada processo, e o
  comando do ETL não conseguiria limpá-lo depois de uma carga. Troquei por
  cache numa tabela do PostgreSQL.
- A validação estrita do esquema OpenAPI apontou dois endpoints com o mesmo
  identificador automático; defini identificadores explícitos.
- Os códigos IBGE de um exemplo do `api.md` estavam errados. Passei a copiar
  os exemplos da documentação de respostas reais da API.

## Identidade visual

Antes de desenhar as telas do dashboard, defini a identidade visual
([identidade-visual.md](identidade-visual.md)). O nome escolhido foi *Alvor*,
a primeira claridade da manhã; o logo é um sol nascendo no horizonte, com
arcos que lembram curvas de nível de um mapa.

Validei o contraste das cores de texto pela fórmula da WCAG e as cores dos
gráficos com um validador que simula os tipos mais comuns de daltonismo.

Dois ajustes no logo: converti a palavra `alvor` em contornos, porque um SVG
com texto depende da fonte instalada em quem abre, e desenhei uma versão
simplificada para o favicon, já que em 16 px os arcos finos e a estrela viram
ruído.

## Dashboard: Panorama

Antes do código, fiz protótipos em HTML com os dados reais de Pernambuco. O
primeiro saiu genérico (cartões, um gráfico de barras, um mapa azul), e as
versões seguintes mudaram o essencial: uma conclusão em destaque na abertura,
o mapa na escala da identidade (da noite ao amanhecer) e três análises com o
gráfico que as prova.

Também testei cada análise com os dados antes de desenhá-la. Duas não se
sustentaram como eu tinha pensado:

- Separar os municípios em quatro perfis de nota × aprovação pela mediana não
  funciona: a aprovação mediana é 99%, então "aprovação baixa" seria 98%. Ficou
  o alerta de aprovação quase total com nota no quartil inferior do país.
- Acompanhar a mesma turma do 5º ao 9º ano dá o mesmo resultado que comparar as
  duas etapas no mesmo ano (correlação de 0,77 contra 0,76).

A comparação com o "IDEB esperado" passou a ser dentro da UF: a UF sozinha
explica 42% das diferenças entre municípios, e a reta nacional misturava a
política do estado com a do município. Dentro de Pernambuco, a relação entre
renda e IDEB é praticamente nula (r = −0,10), o que virou uma das análises.

Ao olhar a queda de matrículas, Custódia aparecia com −45% de 2021 a 2025. A
queda era toda da EJA, de 9,5 mil para 1,7 mil matrículas; o ensino regular
estava estável. A variação de matrículas passou a considerar só o ensino
regular.

Para o Panorama, a API ganhou campos na tabela por município (nota e
aprovação, alunos sem internet, esperado na UF, municípios parecidos) e o
endpoint de desigualdade por edição.

No React, testar outros recortes além de PE mostrou problemas que o protótipo
escondia:

- o protótipo colocava PE em 19º entre as UFs; o certo é 17º, empatado com RJ
  e TO, porque a ordenação deixava PE por último entre os empatados;
- "O IDEB de Brasil" e "de Bahia": os nomes precisam do artigo certo;
- as faixas de cor do mapa estavam fixas para os anos iniciais, e no ensino
  médio quase tudo caía na primeira faixa; agora vêm da distribuição do
  recorte;
- "4,3, acima do Brasil (4,3)" no empate;
- "14.867 mil" alunos no recorte do Brasil, agora "14,9 mi".

Para conferir o layout de celular, as capturas automáticas não serviam: a
janela do navegador sem interface não fica mais estreita que 492 px. Passei a
testar a página dentro de um quadro de 390 px.

## Dashboard: Diagnóstico e Onde agir

O Diagnóstico separa o IDEB em nota e aprovação. Em Pernambuco, 93% das
diferenças entre municípios vêm da nota: a aprovação mediana já passa de
98,5%. A ideia de mostrar a perda de posição dos anos iniciais para os finais
não se confirmou em PE (114 de 185 municípios ganham posição, e parte disso é
regressão à média). A análise completa só aparece quando há perda recorrente,
como em MG; em PE fica uma nota curta.

A primeira versão do Onde agir repetia gráficos do Panorama e do Diagnóstico.
Virou uma tabela de alertas por município, ordenada por quantos alertas cada
um acumula e pela gravidade de cada alerta.

## Dashboard: Demografia e escola

A primeira ideia era cruzar a variação da população com a das matrículas. Ao
conferir os dados, a população de Pernambuco cresceria 5,6% de 2022 a 2025,
o que não é real: as estimativas posteriores ao Censo foram recalibradas.
A população ficou só como porte do município.

Somar as etapas do Censo também enganava: a educação profissional inclui o
técnico integrado, que já está no ensino médio. A cascata usa infantil,
fundamental, médio e EJA.

A primeira versão comparava 2021 com 2025. Em 2021 a educação infantil ainda
estava no fundo da queda da pandemia: na rede privada de PE, ela cresceu 30%
de 2021 para 2022. Contando a partir de 2021, a "troca de rede" nas cidades
grandes aparecia também no Brasil; a partir de 2022, ela some no Brasil e se
mantém em PE. A série passou a começar em 2022, inclusive no alerta de queda
de matrículas do Onde agir.

Os achados em Pernambuco, de 2022 a 2025:

- o ensino regular ficou estável (−0,6%): a educação infantil ganhou 9,5% e
  o fundamental perdeu 3,3%; a EJA perdeu 18%;
- a rede pública perdeu 1,8% e a privada ganhou 3,3%;
- em Recife e Jaboatão, a privada ganhou mais alunos do que a pública perdeu;
  nos municípios de até 10 mil habitantes, a pública perdeu 4,4% e a privada,
  com 2,6% dos alunos, praticamente não mudou.

Os títulos só afirmam uma diferença quando ela passa de 1 ponto percentual;
no Brasil, municípios pequenos e grandes perdem matrículas em ritmo parecido,
e o painel diz isso.

A página não espera a tabela por município, que no recorte do Brasil leva
alguns segundos e só alimenta o painel lateral.

## Dashboard: Explorar

A aba Explorar é a tabela de consulta: busca sem acento, filtros rápidos
combináveis, ordenação por qualquer coluna (sem valor vai sempre para o fim)
e exportação em CSV para Excel em português (";", vírgula decimal e BOM).

As barras dentro das células ficaram numa trilha separada, à esquerda do
número; na primeira versão elas passavam por baixo do texto. A escala usa o
98º percentil, para um caso extremo não achatar os outros. O IDEB ficou sem
barra: de zero até 10, todas ficavam quase cheias.

Ordenando o Brasil pelo IDEB, os primeiros eram municípios do CE e de AL com
IDEB 10,0 e nota 9,99. É o dado publicado pelo INEP, mas a página passou a
avisar quando o recorte tem IDEB de 9,5 ou mais.

## Dashboard: ficha do município

A ficha (`/municipio/:codigo`) junta o que as abas mostram sobre um município:
posição no IDEB da UF (com empates), diferença do esperado, evolução das três
etapas desde 2005 com a UF e o Brasil, municípios parecidos com IDEB maior, os
seis alertas do Onde agir e as matrículas por etapa desde 2022. Os painéis de
evolução usam a mesma escala, para as etapas poderem ser comparadas.

A API da ficha passou a devolver a série oficial da UF e do Brasil; antes só
vinha a edição mais recente. No ensino médio, a UF não tem rede pública
publicada e a ficha usa a estadual, com a observação no painel.

Na rede estadual, a ficha do Recife mostrava "1º de 2" e "+0,5 do esperado".
Só dois municípios de PE têm IDEB da rede estadual nos anos iniciais, e o
esperado na UF não tinha número mínimo: com dois municípios, ele é quase a
média deles, e o DF, com um só, ficava sempre com diferença zero. O esperado
passou a exigir 10 municípios na UF; abaixo disso fica nulo, a ficha explica
por que não há posição nem esperado, e os alertas que dependem de um dado
ausente aparecem como "sem dado para avaliar", não como "dentro do limite".

Os alertas da ficha usam a mesma regra do Onde agir. O painel lateral ainda
tinha critérios próprios (por exemplo, 80% sem internet em vez de 50%); foi
alinhado na revisão seguinte.

## Cobertura do IDEB por rede

Filtrando o Acre nos anos finais da rede municipal, o mapa ficou quase todo
escuro, sem nome nos municípios, e a abertura mostrava "0,8 ponto separa os
10% melhores dos 10% piores" calculado com 9 municípios. Contando por UF,
etapa e rede, o problema era geral: o ensino médio municipal tem IDEB em 44
municípios do país, os anos iniciais da rede estadual têm 2 em PE, e o DF é
um município só.

O que mudou:

- endpoint `indicadores/cobertura/` com a contagem por etapa e rede;
- os filtros mostram a cobertura quando ela é incompleta ("Municipal · 9 de
  22") e um aviso no topo das abas explica e oferece a rede pública;
- percentis, correlação, peso da nota e a manchete de desigualdade só com 10
  municípios ou mais;
- no mapa, municípios sem IDEB ficam hachurados, com nome e motivo na dica, e
  o clique abre a ficha, que mostra as outras etapas;
- os pontos de atenção do painel lateral usam os critérios do Onde agir.

Os cliques (mapa, gráficos, tabelas, painel, ficha e filtros) foram testados
num navegador controlado por script, em PE, no Acre e no Brasil.

## Anos misturados entre as fontes

Na edição de 2005, a abertura mostrava "48% dos alunos sem internet", dado
do Censo Escolar de 2025, porque o resumo sempre usava o Censo mais recente.
O mesmo acontecia com o PIB: o esperado pela riqueza e a correlação com a
renda de 2005 usavam o PIB de 2022.

A regra passou a ser usar o dado do ano da edição ou do ano anterior mais
próximo. O resumo ganhou o parâmetro `ano`, e a tabela por município usa o
PIB e a população até o ano da edição. Antes de 2021 não há Censo Escolar
carregado: a abertura diz isso, o mapa esconde o indicador de internet e o
índice das análises mostra só as que têm dados. Em 2005, a correlação entre
renda e IDEB em PE é 0,18; com o PIB de 2022, o número seria outro.

## Revisão das manchetes e da desigualdade

A manchete "O IDEB subiu, mas Pernambuco ficou mais desigual" aparecia em
quase todas as UFs. Gerando as manchetes das 27 UFs nas três etapas, dois
problemas apareceram:

- o IDEB dos anos iniciais subiu nas 27 UFs de 2023 para 2025: "subiu" não
  diferencia nenhuma delas;
- a desigualdade era medida só em pontos. Em PE, a distância entre os 10%
  melhores e os 10% piores foi de 0,94 para 1,7, mas a mediana foi de 2,8 para
  5,8; em proporção, caiu de 34% para 29%. Em 22 das 27 UFs a proporção caiu.

A manchete passou a destacar o fato mais incomum do recorte em relação às
outras UFs (posição entre as três primeiras ou últimas, variação entre as
maiores ou menores sem empate amplo, distância de 0,5 ponto ou mais para o
Brasil, internet 10 pontos acima ou abaixo do país, desigualdade que mudou nas
duas medidas). As 81 manchetes de 2025 passaram a usar oito tipos de fato.

A auditoria também achou um dado faltando: o IDEB do Brasil nos anos finais de
2023, perdido por um código de coluna vazio na planilha do INEP (ver etl.md).

O insight de internet dizia que 24 municípios reúnem metade dos alunos sem
internet em PE. Metade de todos os alunos está em 21: a concentração é o
tamanho das redes. O texto passou a dizer isso, a mostrar a proporção de cada
município e a apontar, entre eles, o de maior proporção.

## Desempenho do gráfico de desigualdade

Ao rolar o Panorama, a página travava quando o gráfico de desigualdade entrava
na tela. Medindo as tarefas longas do navegador, a causa era só esse gráfico:
um círculo SVG por município e edição (2.061 elementos em PE), cada um com
animação e eventos próprios. Cada edição passou a ser um único caminho, e um
só tratador de mouse acha o ponto mais próximo do cursor. Foram 58 elementos,
nenhuma tarefa longa e quadros a cada 17 ms, contra uma pausa de 350 ms antes.

## Internet: qual variável do Censo

O número de alunos sem internet usa `IN_INTERNET_ALUNOS`, internet disponível
para uso dos alunos. Conferindo os microdados de 2021 a 2025, não há respostas
vazias, e as escolas sem conexão nenhuma vêm com 0 nessa variável. Mas a
escolha muda muito o resultado: em PE, em 2025, 1,1% dos alunos da rede
pública estão em escolas sem conexão nenhuma, 18,5% em escolas sem internet
usada no ensino e 47,9% em escolas sem internet para os alunos. Os rótulos,
que diziam "sem internet na escola", passaram a dizer "em escolas sem
internet para os alunos", e a abertura mostra os dois números. A seção
Insights do `dados.md` passou a documentar o cálculo de cada indicador.

## Docker completo e atualização automática

O backend ganhou uma imagem própria, e o `docker compose up -d --wait` passou
a subir banco, API, dashboard e o agendador. A API aplica as migrations ao
subir; o agendador espera a API ficar saudável para não aplicar migrations ao
mesmo tempo.

Para a atualização, olhei como o ETL decide o que carregar: ele compara o
hash da origem e reaproveita os arquivos do INEP já baixados. O agendador usa
`--atualizar-arquivos` para buscar a versão nova; se o arquivo não mudou, a
carga é pulada. Testado no container: os arquivos do IDEB oficial foram
baixados para o volume e a carga terminou como "sem alterações". Como o Censo
sai uma vez por ano e o IDEB a cada dois, a atualização é mensal.

Os logs foram para um volume: montar a pasta `logs/` da máquina funcionava no
Windows, mas num clone novo no Linux o Docker cria a pasta como root, e o
usuário do container não consegue escrever nela.

## Teste num clone limpo

Para conferir as instruções do README como alguém de fora as seguiria,
clonei o repositório numa pasta nova, copiei o `.env.example`, subi com
`docker compose up -d --wait` e rodei a carga completa no container. Os
serviços subiram em 28 segundos, e as sete fontes carregaram em 9 minutos,
incluindo o download de cerca de 750 MB (uma falha de conexão com o servidor
do INEP foi repetida automaticamente). As contagens de todas as tabelas
ficaram iguais às do banco de desenvolvimento.
