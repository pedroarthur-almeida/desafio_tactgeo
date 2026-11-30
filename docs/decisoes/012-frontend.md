# ADR 012: Frontend do dashboard

## Contexto

O dashboard mostra indicadores, um mapa dos municípios e análises que cruzam as
fontes, com filtros de recorte (UF, etapa, rede, edição). Os cálculos pesados
ficam na API ([ADR 011](011-api.md)); o frontend monta a visualização e as
frases a partir das respostas. Identidade visual em
[identidade-visual.md](../identidade-visual.md).

## Decisão

- React 19 com TypeScript (modo estrito), criado com Vite.
- TanStack Query para as chamadas à API, com cache em memória e sem
  recarregar ao voltar para a aba (os dados só mudam quando o ETL roda).
- React Router; os filtros ficam no endereço (`?uf=PE&etapa=AI&rede=PUBLICA&ano=2025`),
  então qualquer visão pode ser compartilhada por link.
- Gráficos desenhados em SVG pelo próprio React, sem biblioteca de gráficos.
  O mapa é pintado num canvas, com projeção plana e correção da longitude pela
  latitude média ([ADR 014](014-desempenho-e-abas-do-dashboard.md)).
- Cinco abas, cada uma com uma pergunta: Visão geral, Aprendizagem,
  Condições, Onde agir e Explorar, mais a ficha do município
  ([ADR 014](014-desempenho-e-abas-do-dashboard.md)).
- Identidade em variáveis CSS (modo claro e escuro), fontes Inter e Manrope
  servidas pelo próprio app (`@fontsource`), sem CDN.
- Textos do painel montados por funções puras (`paginas/*/textos.ts`,
  `paginas/visao-geral/manchete.ts`), testadas: nenhuma conclusão é escrita à
  mão para um recorte específico. A manchete da Visão geral destaca o fato
  mais incomum do IDEB do recorte entre as UFs.
- Lógica de cada aba em hooks (`src/hooks/`), componentes reutilizáveis em
  `src/componentes/`.
- Análises de distribuição (percentis, correlações) só com 10 municípios ou
  mais no recorte; abaixo disso, a aba explica e não calcula.
- Gráficos com milhares de pontos desenhados como um caminho por série, com um
  só tratador de mouse, em vez de um elemento por ponto.
- Filtros numa lista própria (padrão listbox do WAI-ARIA), em vez do select
  nativo, cuja lista aberta seguia o tema do sistema e ficava ilegível no modo
  escuro. No celular, o select nativo, mais adequado ao toque.
- O `docker compose up` serve o build de produção pelo nginx. Para editar com
  recarga, o serviço `frontend-dev` roda o Vite, que repassa `/api`, `/static`
  e `/admin` ao backend (`API_ALVO`); o `node_modules` fica num volume do
  Docker.
- Qualidade: ESLint, checagem de tipos, Vitest e build no CI.

## Justificativa

- O app é uma única página com navegação por abas; não há necessidade de
  renderização no servidor.
- Os gráficos têm formas específicas (pontos por edição com faixa de
  percentis, dispersão em escala logarítmica, barras divergentes). Uma
  biblioteca pronta imporia o visual padrão dela e ainda exigiria
  customização extensa.
- A projeção plana evita um problema comum do d3-geo com o sentido dos
  polígonos do GeoJSON do IBGE e basta para um estado ou para o país.
- Filtros no endereço dispensam estado global e preservam o recorte ao
  navegar entre as abas.
- O proxy (Vite em desenvolvimento, nginx no build) elimina CORS e mantém as
  chamadas relativas (`/api/v1/...`).
- Com o Node só no container, quem roda o projeto não precisa instalar nada
  além do Docker, e as dependências ficam fora da pasta do projeto.

## Alternativas descartadas

- Next.js: renderização no servidor sem necessidade para um dashboard
  consumido pelo navegador.
- Recharts, Chart.js, ECharts: visual padrão difícil de adaptar à identidade e
  às formas de gráfico usadas.
- Leaflet ou Mapbox: mapa de ruas e tiles externos sem necessidade; o
  coroplético dos municípios é desenhado com os contornos que a API já serve.
- Redux ou Zustand: o único estado compartilhado são os filtros, que vivem no
  endereço; o resto é cache de servidor.
- Tailwind: a identidade já está em poucas variáveis CSS e classes próprias.

## Consequências

- Gráficos novos exigem escrever o SVG; em troca, todos seguem a identidade
  sem exceções.
- Enquanto o backend rodava na máquina, ele precisava escutar em `0.0.0.0` para
  o container do dashboard alcançá-lo. Resolvido no
  [ADR 013](013-docker-e-atualizacao-automatica.md), com os dois no Docker.
- Cada frase gerada precisa de teste para os casos-limite (empates, recorte
  sem dados, um município só) e de conferência nas 27 UFs e nas três etapas:
  concordância e empates falham em recortes específicos.
