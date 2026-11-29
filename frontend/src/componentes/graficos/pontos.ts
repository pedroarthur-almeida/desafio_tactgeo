/**
 * Apoio aos gráficos com um ponto por município. Com milhares de pontos, um elemento SVG
 * por ponto (cada um com estilo, animação e eventos) trava o navegador a cada troca de
 * filtro. Os pontos de um mesmo grupo viram um único caminho, e um só tratador de mouse
 * acha o ponto mais próximo do cursor.
 */

export interface Posicionado {
  cx: number;
  cy: number;
}

/** Caminho SVG com um círculo em cada ponto (dois arcos por círculo). */
export function circulos(pontos: Posicionado[], raio: number): string {
  let d = "";
  for (const { cx, cy } of pontos) {
    d += `M${(cx - raio).toFixed(1)} ${cy.toFixed(1)}a${raio} ${raio} 0 1 0 ${2 * raio} 0a${raio} ${raio} 0 1 0 ${-2 * raio} 0`;
  }
  return d;
}

/** Posição do cursor nas coordenadas do viewBox (largura `W`) do SVG. */
export function posicaoNoSvg(e: React.MouseEvent<SVGSVGElement>, W: number): [number, number] {
  const caixa = e.currentTarget.getBoundingClientRect();
  const escala = W / caixa.width;
  return [(e.clientX - caixa.left) * escala, (e.clientY - caixa.top) * escala];
}

/** Ponto mais próximo de (px, py), até `limite` unidades do viewBox; nulo se nenhum. */
export function maisProximo<T extends Posicionado>(pontos: T[], px: number, py: number, limite = 12): T | null {
  let melhor: T | null = null;
  let distancia = limite * limite;
  for (const p of pontos) {
    const d = (p.cx - px) ** 2 + (p.cy - py) ** 2;
    if (d < distancia) {
      melhor = p;
      distancia = d;
    }
  }
  return melhor;
}
