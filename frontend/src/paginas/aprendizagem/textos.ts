/** Frases da aba Aprendizagem, montadas a partir dos números (testadas em testes/aprendizagem.test.ts). */

import type { TipoDeDesigualdade } from "../visao-geral/manchete";
import { em } from "../visao-geral/textos";
import { numero } from "../../util/formato";

const maiuscula = (texto: string) => texto.replace(/^./, (c) => c.toUpperCase());

export function tituloDaTrajetoria(nome: string, recorrentes: number, mediana: number | null): string {
  if (recorrentes > 0) return `${recorrentes} ${recorrentes === 1 ? "município perde" : "municípios perdem"} posição nos anos finais edição após edição`;
  if (mediana !== null && mediana >= 0) return `${maiuscula(em(nome))}, os anos finais não ficam para trás`;
  return `${maiuscula(em(nome))}, os municípios perdem posição nos anos finais`;
}

export type FatoDaAprendizagem = "aprova" | "fluxo" | "desigualdade" | "anos-finais";

export interface FatosDaAprendizagem {
  nome: string;
  /** Municípios com IDEB no recorte e, deles, os que aprovam sem aprender. */
  municipios: number;
  aprovaSemAprender: number;
  /** Parcela que aprova sem aprender em cada UF com municípios suficientes; nulo no Brasil. */
  parcelasDasUfs: number[] | null;
  /** A mesma parcela no Brasil, para comparar; nula no próprio Brasil. */
  parcelaBrasil: number | null;
  pesoDaNota: number | null;
  desigualdade: { tipo: TipoDeDesigualdade; anoInicial: number } | null;
  recorrentes: number;
}

const pct = (v: number) => `${numero(v * 100)}%`;
const ordinal = (k: number) => (k === 1 ? "a maior" : `a ${k}ª maior`);

/**
 * Título da aba pelo fato mais incomum do recorte, nesta ordem: parcela que aprova sem
 * aprender entre as 3 maiores das UFs; reprovação e abandono pesando (nota abaixo de 70%
 * das diferenças); desigualdade que cresceu mais que o IDEB; perda recorrente nos anos
 * finais em 5% dos municípios ou mais; nenhum município aprovando sem aprender. Sem nada
 * disso, a parcela comparada à do Brasil. Nos anos iniciais a nota responde por mais de 70%
 * das diferenças em todas as UFs: "o que separa é a aprendizagem" não diferencia nenhuma.
 */
export function escolherTituloDaAprendizagem(f: FatosDaAprendizagem): { fato: FatoDaAprendizagem; titulo: string } {
  const lugar = maiuscula(em(f.nome));
  const parcela = f.municipios ? f.aprovaSemAprender / f.municipios : 0;
  if (f.parcelasDasUfs && parcela > 0) {
    const posicao = f.parcelasDasUfs.filter((p) => p > parcela).length + 1;
    if (posicao <= 3)
      return {
        fato: "aprova",
        titulo: `${lugar}, ${pct(parcela)} dos municípios aprovam quase todos os alunos com nota entre as 25% mais baixas do país, ${ordinal(posicao)} proporção entre as UFs.`,
      };
  }
  if (f.pesoDaNota !== null && f.pesoDaNota < 0.7)
    return { fato: "fluxo", titulo: `${lugar}, reprovação e abandono pesam: ${pct(1 - f.pesoDaNota)} das diferenças de IDEB vêm da aprovação.` };
  if (f.desigualdade?.tipo === "mais")
    return {
      fato: "desigualdade",
      titulo: `${lugar}, a distância entre os melhores e os piores municípios cresceu mais que o IDEB desde ${f.desigualdade.anoInicial}.`,
    };
  if (f.recorrentes >= Math.max(3, 0.05 * f.municipios))
    return { fato: "anos-finais", titulo: `${lugar}, ${numero(f.recorrentes)} municípios perdem posição nos anos finais edição após edição.` };
  if (f.parcelasDasUfs && f.aprovaSemAprender === 0)
    return { fato: "aprova", titulo: `${lugar}, nenhum município aprova quase todos os alunos com nota entre as 25% mais baixas do país.` };
  return {
    fato: "aprova",
    titulo:
      f.parcelaBrasil !== null
        ? `${lugar}, ${pct(parcela)} dos municípios aprovam quase todos os alunos sem que aprendam o esperado; no Brasil, ${pct(f.parcelaBrasil)}.`
        : `${lugar}, ${numero(f.aprovaSemAprender)} municípios (${pct(parcela)}) aprovam quase todos os alunos sem que aprendam o esperado.`,
  };
}

/** Título das análises quando o título da aba já usou o fato delas: o mesmo assunto, pelos números. */
export function tituloDoPeso(pesoDaNota: number): string {
  return pesoDaNota >= 0.7
    ? `${pct(pesoDaNota)} das diferenças de IDEB entre os municípios vêm da nota, e não da aprovação`
    : `${pct(1 - pesoDaNota)} das diferenças de IDEB entre os municípios vêm da aprovação`;
}

/** Título da desigualdade quando a do título da aba já deu os pontos: a mesma distância em proporção da mediana. */
export function tituloDaProporcao(proporcao: [number, number], anoInicial: number): string {
  return `Em proporção da mediana, a distância entre os melhores e os piores municípios foi de ${pct(proporcao[0])} para ${pct(proporcao[1])} desde ${anoInicial}`;
}
