/** Paginação das tabelas: quais números de página aparecem. */

/** Páginas a mostrar, com `null` no lugar das reticências. */
export function paginasVisiveis(atual: number, ultima: number): (number | null)[] {
  const conjunto = new Set([1, ultima, atual - 1, atual, atual + 1].filter((p) => p >= 1 && p <= ultima));
  // Uma página só entre dois números vale mais que as reticências.
  if (conjunto.has(3) && !conjunto.has(2) && ultima >= 3) conjunto.add(2);
  if (conjunto.has(ultima - 2) && !conjunto.has(ultima - 1) && ultima >= 3) conjunto.add(ultima - 1);
  const ordenadas = [...conjunto].sort((a, b) => a - b);
  return ordenadas.flatMap((p, i) => (i > 0 && p - ordenadas[i - 1]! > 1 ? [null, p] : [p]));
}
