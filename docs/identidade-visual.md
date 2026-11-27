# Identidade visual

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="marca/alvor-logo-escuro.svg">
    <img src="marca/alvor-logo.svg" alt="Alvor" height="64">
  </picture>
</p>

Nome, logo, cores e fontes do Alvor, e as regras de uso no dashboard.

## Nome

*Alvor*: a primeira claridade da manhã. Grafado em minúsculas no logo e na
interface: `alvor`.

## Logo

Símbolo: sol nascendo no horizonte, com dois arcos desenhados como curvas de
nível de um mapa e a estrela da manhã no alto.

Palavra: Manrope ExtraBold, convertida em contornos (não depende da fonte
instalada), com a linha de base sobre o horizonte do símbolo.

| Arquivo | Uso |
|---|---|
| [`alvor-logo.svg`](marca/alvor-logo.svg) | Logo completo, em fundos claros |
| [`alvor-logo-escuro.svg`](marca/alvor-logo-escuro.svg) | Logo completo, em fundos escuros |
| [`alvor-logo-mono.svg`](marca/alvor-logo-mono.svg) | Uma cor só (impressão, documentos em preto e branco) |
| [`alvor-simbolo.svg`](marca/alvor-simbolo.svg) · [`alvor-simbolo-escuro.svg`](marca/alvor-simbolo-escuro.svg) | Só o símbolo, quando o nome já aparece ao lado |
| [`alvor-icone.svg`](marca/alvor-icone.svg) | Ícone de aplicativo (fundo escuro arredondado) |
| [`favicon.svg`](marca/favicon.svg) | Ícone da aba do navegador; versão simplificada, que troca de cor no modo escuro |

Uso:

- Abaixo de 32 px: `favicon.svg`.
- Área livre mínima ao redor: a altura do sol.
- Sem distorção, rotação, troca de cores, sombra ou contorno.

## Cores

![Paleta de cores do Alvor](marca/paleta.svg)

Interface neutra (grafite e off-white). A cor da marca, âmbar, é restrita a
destaques: logo, item ativo do menu, botão principal e insight em evidência.
Nunca em blocos de texto.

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

Entre parênteses: contraste com o fundo. Todos acima de 4,5:1 (WCAG AA).

### Gráficos

Cada escala tem uma função fixa:

| Função | Cores | Onde |
|---|---|---|
| Identificar (categórica) | Anos iniciais `#2B6CD4`, anos finais `#D9791A`, ensino médio `#16A08F`; no modo escuro, `#4A8BE8`, `#DD8622`, `#1FA996` | Comparações entre etapas de ensino |
| Intensidade (sequencial) | `#DCE8F8` → `#A9C6EE` → `#6F9FE0` → `#3B74CC` → `#1F4F9C` | Mapa do IDEB e outros mapas de valor |
| Abaixo ou acima (divergente) | `#B8561C` → `#E0A476` → `#E9E7E2` → `#7EA6E0` → `#2B5FB5` | Diferença entre o IDEB observado e o esperado pela riqueza do município |
| Situação | Atingiu a meta `#1F7A3F`, abaixo da meta `#B3261E`, variação atípica `#A35A0C`; no modo escuro, `#5CC282`, `#F0776C`, `#F2A43A` | Selos e avisos, sempre com ícone e texto |

Regras:

- Cor fixa por etapa em todos os gráficos; filtros não repintam séries.
- Sequencial em um só tom, do claro (menor) ao escuro (maior).
- Divergente com cinza no ponto neutro ("dentro do esperado"), quente abaixo
  e frio acima.
- Cor nunca é a única codificação: legenda e rótulos diretos nos gráficos;
  ícone e texto nos selos de situação.

Cores das etapas validadas para protanopia e deuteranopia (pares
distinguíveis nos modos claro e escuro) e com contraste mínimo de 3:1 com o
fundo dos gráficos.

## Tipografia

| Fonte | Uso |
|---|---|
| [Manrope](https://fonts.google.com/specimen/Manrope) | Logo e títulos |
| [Inter](https://fonts.google.com/specimen/Inter) | Texto da interface, rótulos e números |

Licença SIL Open Font License. Tabelas e eixos usam
`font-variant-numeric: tabular-nums`; números de destaque dos cartões usam
algarismos proporcionais.
