/**
 * Frases da aba Demografia e escola, montadas a partir dos números para valerem em
 * qualquer recorte. Testadas em src/testes/demografia.test.ts.
 */

import type { DegrauDaCascata, PorteComSaldo, ResumoMatriculas } from "../../hooks/useDemografia";
import { comSinal, deltaAbreviado, numero, percentualComSinal } from "../../util/formato";
import { em } from "../panorama/textos";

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

export function tituloDaDemografia(nome: string, r: ResumoMatriculas): string {
  const { queda, alta } = extremos(r.degraus);
  const ano = r.inicio.ano;
  const local = maiuscula(em(nome));
  if (queda.delta < 0 && alta.delta > 0) {
    return `${local}, ${queda.rotulo} perdeu ${pct(queda.percentual)} das matrículas desde ${ano}, e ${alta.rotulo} ganhou ${pct(alta.percentual)}.`;
  }
  if (alta.delta <= 0) return `${local}, todas as etapas perderam matrículas desde ${ano}; a maior perda foi ${queda.rotulo.replace(/^(a|o) /, "n$1 ")}.`;
  return `${local}, todas as etapas ganharam matrículas desde ${ano}; o maior ganho foi ${alta.rotulo.replace(/^(a|o) /, "n$1 ")}.`;
}

export function tituloDaCascata(r: ResumoMatriculas): string {
  const eja = r.degraus.find((d) => d.chave === "eja")!;
  if (eja.delta < 0 && Math.abs(r.variacaoRegular ?? 0) < ESTAVEL) {
    const { queda, alta } = extremos(r.degraus.filter((d) => d.regular));
    return alta.delta > 0 && queda.delta < 0
      ? `Sem a EJA, as matrículas ficam estáveis: ${alta.rotulo} cresce e ${queda.rotulo} encolhe`
      : "Sem a EJA, as matrículas do ensino regular ficam estáveis";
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

export function tituloDasRedes(r: ResumoMatriculas): string {
  const pub = r.variacaoPublica ?? 0;
  const pri = r.variacaoPrivada ?? 0;
  if (pub < 0 && pri > 0) return "A rede pública perde alunos enquanto a privada ganha";
  if (pub < 0 && pri <= 0) return "As duas redes perdem alunos, e a pública perde mais";
  if (pub >= 0 && pri > pub) return "As duas redes crescem, e a privada cresce mais";
  return "A rede pública cresce mais que a privada";
}

export function textoDasRedes(nome: string, r: ResumoMatriculas, comBrasil: boolean): string {
  const [antes, depois] = r.participacaoPrivada;
  let texto = `A rede privada passou de ${numero(antes, 1)}% para ${numero(depois, 1)}% das matrículas do ensino regular ${em(nome)}.`;
  if (comBrasil) texto += ` No Brasil, a pública variou ${comSinal(r.brasilPublica, 1)}% e a privada ${comSinal(r.brasilPrivada, 1)}%.`;
  if ((r.variacaoPublica ?? 0) < 0 && (r.variacaoPrivada ?? 0) > 0)
    texto += " A privada ganhou alunos enquanto a pública perdia: parte da queda pode ser troca de rede, e não falta de crianças.";
  return texto;
}

/** "de até 10 mil habitantes", "de 20 a 50 mil habitantes", "de 500 mil habitantes ou mais". */
export function descricaoDoPorte(p: Pick<PorteComSaldo, "porte" | "rotulo">): string {
  if (p.porte === "ate_10_mil") return "de até 10 mil habitantes";
  if (p.porte === "500_mil_ou_mais") return "de 500 mil habitantes ou mais";
  return `de ${p.rotulo} habitantes`;
}

/** Menor e maior porte com pelo menos 2 municípios (um município sozinho não é padrão). */
export function portesDosExtremos(portes: PorteComSaldo[]) {
  const validos = portes.filter((p) => p.municipios >= 2);
  return validos.length >= 2 ? { pequeno: validos[0]!, grande: validos[validos.length - 1]! } : null;
}

export function tituloDosPortes(portes: PorteComSaldo[]): string {
  const ext = portesDosExtremos(portes);
  if (!ext) return "Como cada rede variou conforme o porte do município";
  const { pequeno, grande } = ext;
  const trocaNasGrandes = grande.contribuicaoPublica < 0 && grande.contribuicaoPrivada > -grande.contribuicaoPublica / 2;
  // "Encolhe" só quando o pequeno perde claramente mais que o grande (1 ponto ou mais).
  const encolheNasPequenas =
    pequeno.saldo < 0 && pequeno.contribuicaoPrivada < -pequeno.contribuicaoPublica / 4 && pequeno.saldo <= grande.saldo - ESTAVEL;
  if (trocaNasGrandes && encolheNasPequenas) return "Nas cidades grandes, os alunos trocam de rede; nas pequenas, a escola encolhe";
  if (encolheNasPequenas) return "Nos municípios pequenos, a rede pública perde alunos e ninguém os recebe";
  if (Math.abs(pequeno.saldo - grande.saldo) < ESTAVEL)
    return pequeno.saldo < 0 && grande.saldo < 0
      ? "Municípios pequenos e grandes perdem matrículas em ritmo parecido"
      : "A variação das matrículas é parecida em municípios de todos os portes";
  if (pequeno.saldo < grande.saldo) return "Os municípios menores perdem mais matrículas que os maiores";
  return "Os municípios maiores perdem mais matrículas que os menores";
}

export function textoDosPortes(portes: PorteComSaldo[]): string {
  const ext = portesDosExtremos(portes);
  if (!ext) return "";
  const frase = (p: PorteComSaldo) => {
    const pub = p.publica_final - p.publica_inicial;
    const pri = p.privada_final - p.privada_inicial;
    return `nos municípios ${descricaoDoPorte(p)}, a rede pública ${pub < 0 ? "perdeu" : "ganhou"} ${qtd(pub)} alunos e a privada ${pri < 0 ? "perdeu" : "ganhou"} ${qtd(pri)}`;
  };
  return `${maiuscula(frase(ext.pequeno))}; ${frase(ext.grande)}.`;
}

/** Recomendação do porte: só fala em troca de rede quando a privada absorve parte da perda. */
export function acaoDosPortes(portes: PorteComSaldo[]): string {
  const ext = portesDosExtremos(portes);
  const pequenas =
    "Nos municípios pequenos, a queda pede rever a rede (turmas, transporte, escolas muito pequenas) sem afastar a escola de quem fica.";
  if (ext && ext.grande.contribuicaoPublica < 0 && ext.grande.contribuicaoPrivada > -ext.grande.contribuicaoPublica / 2)
    return `${pequenas} Nas cidades grandes, a pergunta é por que as famílias deixam a rede pública.`;
  return `${pequenas} Onde a rede privada quase não cresce, a queda vem de haver menos alunos, e o planejamento de vagas e turmas precisa acompanhar.`;
}
