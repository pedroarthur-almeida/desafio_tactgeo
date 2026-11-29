/** Frases da ficha do município, montadas a partir dos números. */

import { numero } from "../../util/formato";
import { de, naEtapa } from "../visao-geral/textos";

/** Diferença menor que isso é "igual": o IDEB é publicado com uma casa decimal. */
const IGUAL = 0.05;

function comparado(valor: number, referencia: number | null, nome: string): string | null {
  if (referencia === null) return null;
  if (Math.abs(valor - referencia) < IGUAL) return `igual ao ${de(nome)}`;
  return `${valor > referencia ? "acima" : "abaixo"} ${de(nome)} (${numero(referencia, 1)})`;
}

export function tituloDaFicha(
  nome: string,
  etapa: string,
  ideb: number | null,
  uf: { nome: string; ideb: number | null },
  brasil: number | null,
): string {
  if (ideb === null) return `${nome} não tem IDEB publicado ${naEtapa(etapa)} para esta rede e edição.`;
  const comUf = comparado(ideb, uf.ideb, uf.nome);
  let comBrasil = comparado(ideb, brasil, "Brasil");
  // "abaixo de Pernambuco (5,8) e do Brasil (6,1)": sem repetir a palavra.
  const sentido = (t: string | null) => t?.split(" ")[0];
  if (comUf && comBrasil && sentido(comUf) === sentido(comBrasil) && sentido(comUf) !== "igual")
    comBrasil = comBrasil.replace(/^(acima|abaixo) /, "");
  const partes = [comUf, comBrasil].filter(Boolean);
  const comparacao = partes.length ? `, ${partes.join(" e ")}` : "";
  return `${nome} tem IDEB ${numero(ideb, 1)} ${naEtapa(etapa)}${comparacao}.`;
}

/** Valor do alerta em frase curta: "87% dos alunos", "nota 5,0 no SAEB", "−0,8 pontos de IDEB". */
export function valorDoAlerta(chave: string, texto: string, unidade: string): string {
  if (chave === "aprova") return `nota ${texto} no SAEB`;
  if (chave === "anos-finais") return unidade;
  return `${texto} ${unidade.replace(/^% /, "")}`;
}

/** Alertas que não podem ser avaliados porque falta o dado de que dependem. */
export function semDadoParaOAlerta(
  chave: string,
  l: {
    diferenca_do_esperado_na_uf: number | null;
    nota_media: number | null;
    alunos: number | null;
    variacao_matriculas_regulares: number | null;
    variacao: number | null;
  },
): boolean {
  const depende: Record<string, unknown> = {
    esperado: l.diferenca_do_esperado_na_uf,
    aprova: l.nota_media,
    internet: l.alunos,
    matriculas: l.variacao_matriculas_regulares,
    atipica: l.variacao,
  };
  return chave in depende && depende[chave] === null;
}

/** "3º de 185" ou "3º de 185, empatado com outros 2". */
export function textoDaPosicao(posicao: number, total: number, empatados: number): string {
  const empate = empatados > 0 ? `, empatado com ${empatados === 1 ? "outro" : `outros ${numero(empatados)}`}` : "";
  return `${numero(posicao)}º de ${numero(total)}${empate}`;
}
