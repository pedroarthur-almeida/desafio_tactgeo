/** Escala de cores do mapa do IDEB (testada em testes/textos.test.ts). */

import { numero } from "../../util/formato";

/**
 * Faixas do mapa pelos sextis do recorte, para as seis cores terem municípios: com faixas
 * fixas, no ensino médio quase todos cairiam na primeira. Com poucos municípios, faixas fixas.
 */
export function faixasDoMapa(idebs: number[]): { cortes: number[]; rotulos: string[] } {
  const fixas = { cortes: [5.0, 5.5, 6.0, 6.5, 7.0], rotulos: ["< 5,0", "5,0", "5,5", "6,0", "6,5", "≥ 7,0"] };
  const valores = [...idebs].sort((a, b) => a - b);
  if (valores.length < 12) return fixas;
  const cortes = [1, 2, 3, 4, 5].map((k) => Math.round(valores[Math.floor((k * valores.length) / 6)]! * 10) / 10);
  const unicos = cortes.filter((c, i) => i === 0 || c > cortes[i - 1]!);
  if (unicos.length < 5) return fixas;
  return { cortes: unicos, rotulos: [`< ${numero(unicos[0], 1)}`, ...unicos.slice(0, 4).map((c) => numero(c, 1)), `≥ ${numero(unicos[4], 1)}`] };
}
