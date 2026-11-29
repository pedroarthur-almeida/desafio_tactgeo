/** Frases da aba Aprendizagem, montadas a partir dos números (testadas em testes/aprendizagem.test.ts). */

import { em } from "../visao-geral/textos";

const maiuscula = (texto: string) => texto.replace(/^./, (c) => c.toUpperCase());

export function tituloDaAprendizagem(nome: string, pesoDaNota: number): string {
  const lugar = maiuscula(em(nome));
  if (pesoDaNota >= 0.7) return `${lugar}, o que separa os municípios é a aprendizagem, não a aprovação.`;
  if (pesoDaNota <= 0.6) return `${lugar}, reprovação e abandono pesam quase tanto quanto a nota.`;
  return `${lugar}, a nota pesa mais que a aprovação nas diferenças de IDEB.`;
}

export function tituloDaTrajetoria(nome: string, recorrentes: number, mediana: number | null): string {
  if (recorrentes > 0) return `${recorrentes} ${recorrentes === 1 ? "município perde" : "municípios perdem"} posição nos anos finais edição após edição`;
  if (mediana !== null && mediana >= 0) return `${maiuscula(em(nome))}, os anos finais não ficam para trás`;
  return `${maiuscula(em(nome))}, os municípios perdem posição nos anos finais`;
}
