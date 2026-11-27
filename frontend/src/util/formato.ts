/** Formatação de números no padrão brasileiro, com o sinal de menos tipográfico. */

export function numero(valor: number | null | undefined, casas = 0): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return "—";
  return valor
    .toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })
    .replace("-", "−");
}

/** Variação com sinal explícito: +0,5 / −0,2 / 0,0. */
export function comSinal(valor: number | null | undefined, casas = 1): string {
  if (valor === null || valor === undefined) return "—";
  const texto = numero(Math.abs(valor), casas);
  return valor > 0 ? `+${texto}` : valor < 0 ? `−${texto}` : texto;
}

/** Milhares ou milhões abreviados: 757 mil, 1,58 mi. */
export function abreviado(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return "—";
  if (Math.abs(valor) >= 1e6) return `${numero(valor / 1e6, 2)} mi`;
  if (Math.abs(valor) >= 1e3) return `${numero(valor / 1e3, 0)} mil`;
  return numero(valor);
}

export function percentil(valores: number[], p: number): number {
  const ordenados = [...valores].sort((a, b) => a - b);
  if (ordenados.length === 0) return NaN;
  const i = p * (ordenados.length - 1);
  const k = Math.floor(i);
  const proximo = ordenados[Math.min(k + 1, ordenados.length - 1)]!;
  return ordenados[k]! + (proximo - ordenados[k]!) * (i - k);
}

/** Correlação de Pearson e reta de mínimos quadrados de y em função de x. */
export function regressao(x: number[], y: number[]): { inclinacao: number; intercepto: number; r: number } | null {
  const n = x.length;
  if (n < 3) return null;
  const mx = x.reduce((a, b) => a + b, 0) / n;
  const my = y.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i]! - mx;
    const dy = y[i]! - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  if (sxx === 0 || syy === 0) return null;
  const inclinacao = sxy / sxx;
  return { inclinacao, intercepto: my - inclinacao * mx, r: sxy / Math.sqrt(sxx * syy) };
}
