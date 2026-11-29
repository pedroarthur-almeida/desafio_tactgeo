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
destaques: logo, item ativo do menu, botão principal, rótulos das análises e
o município em evidência. Nunca em blocos de texto.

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
| Fundo da página | `#F7F6F3` | `#0C0F14` |
| Superfície (cartões, painéis) | `#FFFFFF` | `#151A22` |
| Bordas e divisórias | `#E4E2DC` | `#242A35` |
| Texto principal | `#1C1F26` (15,3:1) | `#ECEEF1` (16,5:1) |
| Texto secundário | `#5B6270` (5,7:1) | `#9AA1AD` (7,4:1) |
| Texto terciário (eixos, rótulos pequenos) | `#676D78` (4,8:1) | `#7A828F` (4,5:1) |

Entre parênteses: o menor contraste com os fundos em que o texto aparece.
Todos atingem 4,5:1 (WCAG AA).

A barra lateral e a abertura do Panorama são sempre noturnas, nos dois modos:
degradê de `#0B1220` a `#111A2C`, com texto `#EEF1F6` (15,4:1), `#9AA6BB`
(7,1:1) e `#78849C` (4,6:1).

### Gráficos

Cada cor tem uma função fixa:

| Função | Modo claro | Modo escuro | Onde |
|---|---|---|---|
| Série principal | `#2B6CD4` | `#4A8BE8` | Pontos e linhas dos municípios |
| Redes pública e privada | `#2B6CD4` e `#16A08F` | `#4A8BE8` e `#1FA996` | Demografia e escola |
| Ganho e perda | `#2B5FB5` e `#B8561C` | `#7EA6E0` e `#E0A476` | Cascata das matrículas, barras da tabela Explorar |
| Destaque e gravidade | `#E8951F` | `#F2A43A` | Município em evidência; intensidade das células na tabela de alertas |
| Variação positiva e negativa | `#1F7A3F` e `#B3261E` | `#5CC282` e `#F0776C` | Variação do IDEB no painel do município, sempre com o sinal |

Os mapas ficam no bloco de abertura, que é escuro nos dois temas:

| Escala | Cores | Onde |
|---|---|---|
| Sequencial, da noite ao amanhecer | `#22375C` → `#38507E` → `#66708A` → `#A08E6C` → `#D99C43` → `#F6CD78` | IDEB e alunos com internet: mais claro, maior |
| Divergente | `#D8743A` → `#8A5A3C` → `#2E3443` → `#3D5F93` → `#7EA9EC` | Diferença do IDEB esperado: laranja abaixo, azul acima, o neutro quase some no fundo |

Municípios sem dado no recorte aparecem hachurados, não com a cor mais baixa
da escala.

Regras:

- A escala sequencial tem luminosidade crescente, então a ordem continua
  legível em escala de cinza.
- Cor nunca é a única codificação: legenda, rótulos diretos e sinal (+/−) nos
  valores.
- O par azul e verde-azulado das redes foi verificado para protanopia e
  deuteranopia, com contraste mínimo de 3:1 com o fundo dos gráficos.

## Tipografia

| Fonte | Uso |
|---|---|
| [Manrope](https://fonts.google.com/specimen/Manrope) | Logo e títulos |
| [Inter](https://fonts.google.com/specimen/Inter) | Texto da interface, rótulos e números |

Licença SIL Open Font License. Tabelas e eixos usam
`font-variant-numeric: tabular-nums`; números de destaque dos cartões usam
algarismos proporcionais.
