# Identidade visual

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="marca/alvor-logo-escuro.svg">
    <img src="marca/alvor-logo.svg" alt="Alvor" height="64">
  </picture>
</p>

A plataforma se chama **Alvor**. Este documento reúne o nome, o logo, as cores,
as fontes e as regras de uso no dashboard.

## Nome

*Alvor* é a primeira claridade da manhã, o começo do dia. A ideia da
plataforma é parecida: trazer à luz o que os números da educação mostram sobre
cada município, inclusive o que não aparece numa primeira leitura, como os
municípios que vão melhor ou pior do que a sua realidade econômica faria
esperar.

É uma palavra curta, fácil de pronunciar e pouco usada por produtos de
tecnologia. Na interface e no logo, aparece em minúsculas: `alvor`.

## Logo

O símbolo é um sol nascendo no horizonte. Os dois arcos em volta do sol são
desenhados como curvas de nível de um mapa, uma referência ao caráter
territorial dos dados (tudo é organizado por município). A pequena estrela no
alto é a estrela da manhã, a última a sumir quando o dia clareia.

A palavra `alvor` usa a Manrope ExtraBold e foi convertida em contornos, para
o logo aparecer igual em qualquer lugar, mesmo sem a fonte instalada. A linha
de base da palavra fica sobre a linha do horizonte do símbolo.

| Arquivo | Uso |
|---|---|
| [`alvor-logo.svg`](marca/alvor-logo.svg) | Logo completo, em fundos claros |
| [`alvor-logo-escuro.svg`](marca/alvor-logo-escuro.svg) | Logo completo, em fundos escuros |
| [`alvor-logo-mono.svg`](marca/alvor-logo-mono.svg) | Uma cor só (impressão, documentos em preto e branco) |
| [`alvor-simbolo.svg`](marca/alvor-simbolo.svg) · [`alvor-simbolo-escuro.svg`](marca/alvor-simbolo-escuro.svg) | Só o símbolo, quando o nome já aparece ao lado |
| [`alvor-icone.svg`](marca/alvor-icone.svg) | Ícone de aplicativo (fundo escuro arredondado) |
| [`favicon.svg`](marca/favicon.svg) | Ícone da aba do navegador; versão simplificada, que troca de cor no modo escuro |

Regras de uso:

- Abaixo de 32 px, usar o `favicon.svg`: os arcos finos e a estrela pequena
  deixam de ser legíveis no símbolo completo.
- Deixar ao redor do logo um espaço livre de pelo menos a altura do sol.
- Não esticar, girar, trocar as cores nem aplicar sombra ou contorno.

## Cores

![Paleta de cores do Alvor](marca/paleta.svg)

A interface é **neutra**, em grafite e off-white. A cor da marca, um âmbar de
"primeira luz", aparece só onde há algo a destacar: o logo, o item ativo do
menu, o botão principal e o insight em evidência. Nunca em blocos grandes de
texto.

### Marca

| Cor | Hex | Uso |
|---|---|---|
| Alvor | `#E8951F` | Preenchimentos (botão principal, marcador ativo), com texto escuro por cima |
| Alvor em texto | `#A35A0C` | Links e textos de destaque no modo claro (contraste 5,2:1 sobre branco) |
| Alvor no modo escuro | `#F2A43A` | Preenchimentos e links no modo escuro (8,3:1 sobre a superfície escura) |
| Destaque suave | `#FBEEDB` | Fundo de um cartão ou linha em evidência, no modo claro |

### Interface

| Papel | Modo claro | Modo escuro |
|---|---|---|
| Fundo da página | `#F7F6F3` | `#0F1217` |
| Superfície (cartões, painéis) | `#FFFFFF` | `#171B22` |
| Bordas e divisórias | `#E4E2DC` | `#262B35` |
| Texto principal | `#1C1F26` (15,3:1) | `#ECEEF1` (16,1:1) |
| Texto secundário | `#5B6270` (5,7:1) | `#9AA1AD` (6,6:1) |

Os números entre parênteses são o contraste com o fundo. Todos passam no
mínimo de 4,5:1 recomendado pelas diretrizes de acessibilidade (WCAG AA) para
texto comum.

### Gráficos

Cada tipo de cor tem uma função, e nenhuma é usada fora dela:

| Função | Cores | Onde |
|---|---|---|
| **Identificar** (categórica) | Anos iniciais `#2B6CD4`, anos finais `#D9791A`, ensino médio `#16A08F`; no modo escuro, `#4A8BE8`, `#DD8622`, `#1FA996` | Comparações entre etapas de ensino |
| **Intensidade** (sequencial) | `#DCE8F8` → `#A9C6EE` → `#6F9FE0` → `#3B74CC` → `#1F4F9C` | Mapa do IDEB e outros mapas de valor |
| **Abaixo ou acima** (divergente) | `#B8561C` → `#E0A476` → `#E9E7E2` → `#7EA6E0` → `#2B5FB5` | Diferença entre o IDEB observado e o esperado pela riqueza do município |
| **Situação** | Atingiu a meta `#1F7A3F`, abaixo da meta `#B3261E`, variação atípica `#A35A0C`; no modo escuro, `#5CC282`, `#F0776C`, `#F2A43A` | Selos e avisos, sempre com ícone e texto |

Regras:

- **Cada etapa tem sempre a mesma cor**, em todos os gráficos. Um filtro que
  esconde uma etapa não repinta as outras.
- **Escala sequencial em um só tom**, do claro (pouco) ao escuro (muito); nada
  de arco-íris.
- **Escala divergente com cinza no meio**: o cinza significa "dentro do
  esperado", e as duas pontas têm tons opostos (quente para abaixo, frio para
  acima).
- **A cor nunca é a única pista.** Gráficos com mais de uma série têm legenda
  e rótulos diretos; selos de situação têm ícone e texto.

As três cores das etapas foram verificadas com um validador de paletas que
simula os tipos mais comuns de daltonismo (protanopia e deuteranopia): todos
os pares continuam distinguíveis, nos modos claro e escuro, e todas as cores
têm contraste de pelo menos 3:1 com o fundo dos gráficos.

## Tipografia

| Fonte | Uso |
|---|---|
| [Manrope](https://fonts.google.com/specimen/Manrope) | Logo e títulos |
| [Inter](https://fonts.google.com/specimen/Inter) | Texto da interface, rótulos e números |

As duas são gratuitas (licença SIL Open Font License). Em tabelas e eixos de
gráficos, os números usam algarismos de largura fixa
(`font-variant-numeric: tabular-nums`), para que as colunas fiquem alinhadas.
Os números grandes dos cartões de indicadores usam os algarismos normais.
