# Requisitos

Onde cada requisito da plataforma está implementado.

## ETL

| Requisito | Onde |
|---|---|
| Ler as bases de dados | [etl.md](etl.md) |
| Tratar inconsistências, duplicidades e valores ausentes | [etl.md](etl.md#validações-e-descartes) |
| Padronizar e relacionar informações de fontes diferentes | Código IBGE como chave; nomes de UF do INEP mapeados para o IBGE ([dados.md](dados.md#como-as-fontes-se-relacionam)) |
| Armazenar os dados processados num banco | PostgreSQL; [resultado da carga](etl.md#resultado-da-carga) |
| Garantir a integridade em novas execuções | [etl.md](etl.md#idempotência) |

## Modelagem

| Requisito | Onde |
|---|---|
| Organização das entidades e relacionamentos | [modelagem.md](modelagem.md#diagrama) |
| Integridade e consistência | [restrições no banco](modelagem.md#integridade), todas com teste |
| Eficiência na recuperação e agregação | [modelagem.md](modelagem.md#desempenho) e [medições da API](api.md#desempenho) |
| Possibilidade de expansão | [modelagem.md](modelagem.md#expansão) |

## API

| Requisito | Onde |
|---|---|
| Consulta aos dados armazenados | [api.md](api.md#endpoints) |
| Filtros | Filtros, busca, ordenação e paginação em todas as listagens |
| Informações detalhadas | Detalhe de município e de escola; ficha completa do município |
| Indicadores e dados agregados | Resumo, ranking, totais do Censo, tabela por município, desigualdade, trajetória entre etapas, matrículas e cobertura ([api.md](api.md#indicadores)) |
| Tratamento de erros e validação | [api.md](api.md#erros) |

## Dashboard

| Requisito | Onde |
|---|---|
| Indicadores relevantes | Visão geral (IDEB, posição entre as UFs, variação, evolução comparada ao Brasil), Aprendizagem (nota e aprovação, aprova sem aprender, distância entre municípios, anos finais), Condições (internet, renda, matrículas), Onde agir (alertas por município), ficha do município; cálculos em [dados.md](dados.md#insights) |
| Gráficos e visualizações interativas | Mapa do IDEB, evolução do recorte e do Brasil, as 27 UFs em duas edições, dispersões, distribuição por edição, histograma, barras por município, barras divergentes, tabela de alertas e evolução por etapa na ficha, com dica e clique que abre o município |
| Filtros para diferentes recortes | UF ou Brasil, etapa, rede e edição, guardados no endereço, com a cobertura de cada rede; na aba Explorar, busca, filtros combináveis, ordenação e exportação em CSV |
| Identidade visual consistente | [identidade-visual.md](identidade-visual.md), aplicada no dashboard (modo claro e escuro) |
| Layout responsivo | Barra lateral no desktop; no celular, topo com os filtros e as abas; tabelas com rolagem lateral |
| Organização e navegação | Cinco abas, uma pergunta cada (Visão geral, Aprendizagem, Condições, Onde agir, Explorar), com o que cada uma responde no menu; página "Como ler o painel"; painel lateral e ficha completa do município ([ADR 014](decisoes/014-desempenho-e-abas-do-dashboard.md)) |

## Infraestrutura e operação

| Requisito | Onde |
|---|---|
| Docker | Banco, API, dashboard e agendador em containers ([ADR 013](decisoes/013-docker-e-atualizacao-automatica.md)); imagem montada e testada no CI |
| Testes automatizados | Backend: modelagem, segurança, ETL e API. Dashboard: textos, cálculos, alertas, ficha do município e interação dos filtros, da paginação e da aba Explorar (Vitest e Testing Library) |
| Documentação da API | Swagger em `/api/docs/`, com o esquema validado no CI |
| Logs do processo de ingestão | Tabela `ExecucaoIngestao` (também em `/api/v1/ingestao/execucoes/`) e `ingestao.log` com rotação |
| Atualização automática dos dados | Serviço `agendador`: a primeira carga no `docker compose up`, quando falta alguma fonte, e `ingerir --todas --atualizar-arquivos` uma vez por mês; fontes sem mudança são puladas pelo hash, e uma trava no banco impede duas cargas ao mesmo tempo |
