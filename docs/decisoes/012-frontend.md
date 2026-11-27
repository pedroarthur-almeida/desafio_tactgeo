# ADR 012: Frontend do dashboard

Status: aceita · 27/11/2026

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
- Mapa e gráficos desenhados em SVG pelo próprio React, sem biblioteca de
  gráficos. O mapa usa uma projeção plana com correção da longitude pela
  latitude média.
- Identidade em variáveis CSS (modo claro e escuro), fontes Inter e Manrope
  servidas pelo próprio app (`@fontsource`), sem CDN.
- Textos do painel montados por funções puras (`paginas/panorama/textos.ts`),
  testadas: nenhuma conclusão é escrita à mão para um recorte específico.
- Em desenvolvimento, o Vite roda num container (`docker-compose.yml`) e
  repassa `/api` ao backend (`API_ALVO`). O `node_modules` fica num volume do
  Docker.
- Qualidade: ESLint, checagem de tipos, Vitest e build no CI.

## Justificativa

- O app é uma única página com navegação por abas; não há necessidade de
  renderização no servidor.
- Os gráficos têm formas específicas (pontos por edição com faixa de
  percentis, curva de concentração, dispersão em escala logarítmica). Uma
  biblioteca pronta imporia o visual padrão dela e ainda exigiria
  customização extensa.
- A projeção plana evita um problema comum do d3-geo com o sentido dos
  polígonos do GeoJSON do IBGE e basta para um estado ou para o país.
- Filtros no endereço dispensam estado global e preservam o recorte ao
  navegar entre as abas.
- O proxy do Vite elimina CORS em desenvolvimento e mantém as chamadas
  relativas (`/api/v1/...`), iguais às de produção.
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
- O backend em desenvolvimento precisa escutar em `0.0.0.0` para o container
  alcançá-lo, até ir também para um container.
