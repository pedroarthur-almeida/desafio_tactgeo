# ADR 014: Desempenho e abas do dashboard

## Contexto

Com o Brasil selecionado, cada troca de filtro travava o Panorama por cerca de
0,9 s, com pausas de até meio segundo. A API respondia em menos de 0,2 s; o
custo estava no navegador e na rede:

- o container servia o React em modo de desenvolvimento, com verificações
  extras a cada atualização;
- a página tinha 16.839 elementos: o mapa, a dispersão de renda e a curva de
  internet desenhavam um elemento SVG por município, cada um com animação;
- as respostas iam sem compressão: 3,5 MB de contornos e 4,7 MB de tabela por
  município, dos quais 1,5 MB em campos que o dashboard não usava.

As abas também misturavam temas: o Panorama falava de IDEB, desigualdade,
internet e renda, e o mapa alternava entre três indicadores. E nada na tela
dizia para que o painel serve, o que é o IDEB ou o que cada filtro e cada aba
significam; no celular, não havia como trocar de aba.

## Decisão

Desempenho:

- O `docker compose up` serve o build de produção pelo nginx, que comprime os
  arquivos e repassa `/api`, `/static` e `/admin` ao backend. O Vite com
  recarga fica no serviço opcional `frontend-dev` (perfil `dev`).
- A API comprime as respostas (`GZipMiddleware`) e as marca com ETag e
  `Cache-Control: no-cache`: o navegador guarda a resposta e, na volta,
  recebe 304 sem corpo se os dados não mudaram.
- A tabela por município aceita `detalhes=false`, sem `pares` e
  `percentual_escolas_com`, e `municipio`, só a linha de um município. O
  dashboard usa a primeira para as visões de conjunto e a segunda para os
  municípios parecidos no painel e na ficha.
- O mapa é pintado num canvas, com os contornos preparados uma vez; o
  município sob o cursor é achado pela geometria. As dispersões desenham cada
  grupo de pontos como um caminho só.

Abas, cada uma com uma pergunta e sem gráfico repetido entre elas:

| Aba | Pergunta |
|---|---|
| Visão geral | Como o IDEB do recorte está entre as UFs e em relação ao Brasil? |
| Aprendizagem | O que explica o IDEB: nota ou aprovação, distância entre municípios, anos finais? |
| Condições | Que contexto cerca as escolas: internet, renda e matrículas? |
| Onde agir | Quem acumula mais alertas? |
| Explorar | Consulta livre por município |

Os endereços antigos (`/diagnostico`, `/demografia`) redirecionam para os
novos, com os mesmos filtros.

Orientação:

- Página "Como ler o painel" (`/sobre`), último item do menu: para que o
  painel serve, o que é o IDEB (com a conta feita com os números do recorte),
  o que cada aba, filtro e edição mostram e os cuidados de leitura. Um "?" ao lado dos filtros leva direto à parte deles.
- Na primeira visita, uma faixa na Visão geral resume o objetivo e aponta essa
  página; fechada, não volta.
- No menu, uma linha sob cada aba diz o que ela responde; nos filtros, a lista
  aberta explica o filtro e cada opção ("Anos iniciais: 1º ao 5º ano").
- No celular, as abas ficam numa linha abaixo dos filtros.
- Cada aba tem um cabeçalho de seção que apresenta as análises numeradas; a
  Onde agir explica os seis alertas (critério e por que importam) antes da
  tabela. Os filtros por alerta ficam numa linha logo acima da tabela, como
  os filtros rápidos do Explorar (os cartões acionam os mesmos filtros), e o
  filtro ativo se repete no rodapé, junto da paginação. Clicar no título da
  coluna não filtra: nas tabelas, esse gesto costuma ordenar, e as duas abas
  precisam se comportar igual.
- A ficha do município acompanha a UF dele: o filtro de território passa a
  mostrar essa UF, e trocá-lo leva à Visão geral da UF escolhida.
- Termos técnicos saem da tela: em vez de "IDEB esperado", "municípios de
  mesma riqueza"; no painel do município, cada número diz o que mede.
- Recorte com menos de 10 municípios (o DF é um só): a Aprendizagem e o Onde
  agir dizem que comparam municípios entre si e levam à ficha de cada um; o
  Explorar tira as colunas e os filtros de comparação.
- Recorte sem nenhum município com IDEB: a tela diz o motivo (o ensino médio
  por município só existe a partir de 2017; a rede não oferece a etapa no
  estado; o INEP não divulgou) e oferece a escolha que tem dados, sem números
  zerados.

Textos:

- Os títulos destacam o fato mais incomum do recorte, e as análises não
  repetem o título da aba nem o próprio texto.
- Na abertura, cada número aparece uma vez: o que a manchete já diz não se
  repete nos números ao lado.
- As recomendações ("Para quem decide") citam os municípios do recorte por
  onde começar e quantos alunos isso alcança, em vez de um conselho igual
  para todos os estados.

## Justificativa

- O `docker compose up` é a forma de rodar o projeto, então ele precisa servir
  o que um usuário veria em produção; o modo de desenvolvimento faz
  verificações extras a cada atualização e é mais lento.
- Compressão, ETag e a tabela enxuta não mudam o que a tela mostra e cortam a
  tela do Brasil de 8,2 MB para 1,3 MB (com gzip); recarregar sem mudança nos
  dados não baixa nada.
- O canvas troca as cores de 5.570 polígonos sem que o navegador refaça o
  layout de milhares de elementos. Medido num navegador, ao trocar filtros com
  o Brasil:

  | Aba | Antes | Depois |
  |---|---|---|
  | Visão geral (antes Panorama) | ~0,9 s por troca, pausa de até 0,5 s | uma tarefa de 65 a 90 ms |
  | Aprendizagem e Condições | pausas de até ~0,3 s | nenhuma tarefa acima de 50 ms |
  | Onde agir | pausas de 0,12 a 0,19 s | uma tarefa de 60 a 150 ms |
  | Explorar | pausas de 0,2 a 0,3 s | uma tarefa de 90 a 180 ms (ordena e filtra as 5.478 linhas) |

- Uma pergunta por aba deixa claro o que cada tela responde; a internet e a
  renda saíram da Visão geral para Condições, a desigualdade para
  Aprendizagem. A Visão geral ganhou a comparação com as 27 UFs, que é a
  pergunta dela.
- Quem abre o painel pela primeira vez não conhece o IDEB nem os termos do
  Censo; as explicações ficam onde a dúvida aparece, no filtro e no menu.

## Alternativas descartadas

- Paginar a tabela no servidor: busca e ordenação no Explorar deixariam de ser
  instantâneas, e 5.500 linhas cabem no navegador. A paginação fica na tela:
  50 municípios por página no Explorar e 25 no Onde agir, com as posições e
  os grupos calculados na lista inteira, e um campo para ir direto a uma
  página.
- TopoJSON para os contornos: menor, mas exige biblioteca nova no ETL e no
  dashboard; com gzip e 4 casas decimais, os contornos do país têm 0,9 MB.
- Cache do JSON já serializado e orjson: o servidor já responde em menos de
  0,2 s; o ganho não seria percebido.
- Redis no lugar do cache no PostgreSQL e gunicorn na API: serviços e
  configuração a mais sem ganho percebido num projeto que roda numa máquina só.

## Consequências

- Editar o dashboard com recarga exige subir o `frontend-dev`
  (`docker compose --profile dev up -d frontend-dev`, porta 5174).
- O mapa em canvas não é lido por leitor de tela município a município; a
  tabela do Explorar continua sendo a forma acessível de consultar cada um.
- A compressão vale só para a API pública e somente leitura, sem segredos nas
  respostas.
