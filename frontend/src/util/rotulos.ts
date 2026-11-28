/** Posicionamento de rótulos nos gráficos. */

/** Afasta rótulos que ficariam um sobre o outro, mantendo a ordem vertical. */
export function espalhar(posicoes: number[], minimo: number): number[] {
  const ordem = posicoes.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p);
  for (let k = 1; k < ordem.length; k++) {
    if (ordem[k]!.p - ordem[k - 1]!.p < minimo) ordem[k]!.p = ordem[k - 1]!.p + minimo;
  }
  const saida = [...posicoes];
  ordem.forEach(({ p, i }) => (saida[i] = p));
  return saida;
}
