/**
 * Frases das matrículas, na aba Condições, montadas a partir dos números para valerem em
 * qualquer recorte. Testadas em src/testes/matriculas.test.ts.
 */

import type { DegrauDaCascata, ResumoMatriculas } from "../../hooks/useMatriculasDoRecorte";
import { comSinal, deltaAbreviado, numero, percentualComSinal } from "../../util/formato";
import { em } from "../visao-geral/textos";

const maiuscula = (texto: string) => texto.replace(/^./, (c) => c.toUpperCase());
/** Percentual sem sinal; com uma casa abaixo de 10% (9,5% e não "10%"). */
const pct = (v: number | null) => `${numero(Math.abs(v ?? 0), Math.abs(v ?? 0) < 10 ? 1 : 0)}%`;
/** Variação pequena demais para chamar de alta ou de queda. */
const ESTAVEL = 1;
/** Quantidade sem sinal, com uma casa nos milhares (igual aos rótulos dos gráficos). */
const qtd = (v: number) => deltaAbreviado(Math.abs(v)).replace("+", "");

function extremos(degraus: DegrauDaCascata[]) {
  const ordenados = [...degraus].sort((a, b) => a.delta - b.delta);
  return { queda: ordenados[0]!, alta: ordenados[ordenados.length - 1]! };
}

export function tituloDaCascata(r: ResumoMatriculas): string {
  const eja = r.degraus.find((d) => d.chave === "eja")!;
  if (eja.delta < 0 && Math.abs(r.variacaoRegular ?? 0) < ESTAVEL) {
    const { queda, alta } = extremos(r.degraus.filter((d) => d.regular));
    return alta.delta > 0 && queda.delta < 0
      ? `Sem a EJA, as matrículas ficam estáveis (${percentualComSinal(r.variacaoRegular)}): ${alta.rotulo} cresce ${pct(alta.percentual)} e ${queda.rotulo} encolhe ${pct(queda.percentual)}`
      : `Sem a EJA, as matrículas do ensino regular ficam estáveis (${percentualComSinal(r.variacaoRegular)})`;
  }
  if (r.deltaRegular >= 0 && eja.delta < 0) return `Sem a EJA, não há queda: o ensino regular ganhou ${qtd(r.deltaRegular)} matrículas`;
  if (r.deltaRegular < 0) return `O ensino regular também encolheu: são ${qtd(r.deltaRegular)} matrículas a menos`;
  return `As matrículas cresceram no ensino regular e na EJA`;
}

export function textoDaCascata(r: ResumoMatriculas): string {
  const regulares = r.degraus.filter((d) => d.regular);
  const { queda, alta } = extremos(regulares);
  const eja = r.degraus.find((d) => d.chave === "eja")!;
  const partes: string[] = [];
  if (alta.delta > 0) partes.push(`${maiuscula(alta.rotulo)} ganhou ${qtd(alta.delta)} matrículas (${percentualComSinal(alta.percentual)})`);
  if (queda.delta < 0) partes.push(`${queda.rotulo} perdeu ${qtd(queda.delta)} (${percentualComSinal(queda.percentual)})`);
  const regular = partes.length ? `${partes.join(" e ")}. ` : "";
  const textoEja =
    eja.delta < 0
      ? `A EJA perdeu ${qtd(eja.delta)}, ${pct(eja.percentual)} do que tinha em ${r.inicio.ano}.`
      : `A EJA ganhou ${qtd(eja.delta)} (${percentualComSinal(eja.percentual)}).`;
  return `${maiuscula(regular)}${textoEja}`;
}

export function textoDasRedes(nome: string, r: ResumoMatriculas, comBrasil: boolean): string {
  const [antes, depois] = r.participacaoPrivada;
  let texto = `A rede privada passou de ${numero(antes, 1)}% para ${numero(depois, 1)}% das matrículas do ensino regular ${em(nome)}.`;
  if (comBrasil) texto += ` No Brasil, a pública variou ${comSinal(r.brasilPublica, 1)}% e a privada ${comSinal(r.brasilPrivada, 1)}%.`;
  if ((r.variacaoPublica ?? 0) < 0 && (r.variacaoPrivada ?? 0) > 0)
    texto += " A privada ganhou alunos enquanto a pública perdia: parte da queda pode ser troca de rede, e não falta de crianças.";
  return texto;
}
