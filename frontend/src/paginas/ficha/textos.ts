/** Frases da ficha do município, montadas a partir dos números. */

import { numero } from "../../util/formato";
import { de, naEtapa } from "../visao-geral/textos";

/**
 * O que a série de escolas conectadas mostra, em uma frase. Mudanças de menos de 5 pontos
 * percentuais contam como estabilidade: a série é por escola, e poucas escolas mexem muito nela.
 */
export function leituraDaInternet(completa: { ano: number; valor: number }[]): string {
  if (oscila(completa))
    return "A parcela sobe e desce muito de um ano para outro, sem uma tendência clara: com poucas escolas, a resposta de cada uma ao Censo pesa vários pontos.";
  const atipicos = anosAtipicos(completa);
  const serie = completa.filter((p) => !atipicos.includes(p.ano));
  const quais = atipicos.map((a) => `${a} (${numero(completa.find((p) => p.ano === a)!.valor)}%)`).join(" e ");
  const aviso = !atipicos.length
    ? ""
    : atipicos.length === 1
      ? ` O valor de ${quais} destoa dos anos vizinhos e pode ser erro de declaração ao Censo; a tendência não o considera.`
      : ` Os valores de ${quais} destoam dos anos vizinhos e podem ser erros de declaração ao Censo; a tendência não os considera.`;
  return tendenciaDaInternet(serie) + aviso;
}

/** Posições da série com um pico isolado (ver `anosAtipicos`). */
function picos(serie: { ano: number; valor: number }[]): number[] {
  const indices: number[] = [];
  for (let i = 1; i < serie.length - 1; i++) {
    const [antes, p, depois] = [serie[i - 1]!.valor, serie[i]!.valor, serie[i + 1]!.valor];
    const salto = Math.min(Math.abs(p - antes), Math.abs(p - depois));
    if (salto >= 30 && Math.sign(p - antes) === Math.sign(p - depois) && Math.abs(antes - depois) < 15) indices.push(i);
  }
  return indices;
}

/** Dois picos em anos seguidos: a série vai e volta, e nenhum ano isolado explica isso. */
function oscila(serie: { ano: number; valor: number }[]): boolean {
  const i = picos(serie);
  return i.some((v, k) => k > 0 && v - i[k - 1]! === 1);
}

/**
 * Anos com um pico isolado: 30 pontos ou mais acima (ou abaixo) dos dois vizinhos, que entre si
 * ficam a menos de 15 pontos. A série nacional não tem esse salto; nos municípios, ele aparece
 * quase sempre em redes de até 20 escolas, onde a resposta de uma só ao Censo muda muito o
 * percentual. Quando a série oscila (picos em anos seguidos), nenhum ano é marcado.
 */
export function anosAtipicos(serie: { ano: number; valor: number }[]): number[] {
  return oscila(serie) ? [] : picos(serie).map((i) => serie[i]!.ano);
}

function tendenciaDaInternet(serie: { ano: number; valor: number }[]): string {
  if (serie.length < 2) return "";
  const primeiro = serie[0]!;
  const ultimo = serie.at(-1)!;
  const pico = serie.reduce((a, b) => (b.valor > a.valor ? b : a));
  const pct = (v: number) => `${numero(v)}%`;
  if (pico.ano < ultimo.ano && pico.valor - ultimo.valor >= 5)
    return `A parcela caiu de ${pct(pico.valor)} em ${pico.ano} para ${pct(ultimo.valor)} em ${ultimo.ano}.`;
  if (ultimo.valor - primeiro.valor >= 5) return `A parcela subiu de ${pct(primeiro.valor)} em ${primeiro.ano} para ${pct(ultimo.valor)} em ${ultimo.ano}.`;
  if (primeiro.valor - ultimo.valor >= 5) return `A parcela caiu de ${pct(primeiro.valor)} em ${primeiro.ano} para ${pct(ultimo.valor)} em ${ultimo.ano}.`;
  return `A parcela pouco mudou desde ${primeiro.ano}.`;
}

/** Diferença menor que isso é "igual": o IDEB é publicado com uma casa decimal. */
const IGUAL = 0.05;

function comparado(valor: number, referencia: number | null, nome: string): string | null {
  if (referencia === null) return null;
  if (Math.abs(valor - referencia) < IGUAL) return `igual ao ${de(nome)}`;
  return `${valor > referencia ? "acima" : "abaixo"} ${de(nome)} (${numero(referencia, 1)})`;
}

export function tituloDaFicha(nome: string, etapa: string, ideb: number | null, uf: { nome: string; ideb: number | null }, brasil: number | null): string {
  if (ideb === null) return `${nome} não tem IDEB publicado ${naEtapa(etapa)} para esta rede e edição.`;
  const comUf = comparado(ideb, uf.ideb, uf.nome);
  let comBrasil = comparado(ideb, brasil, "Brasil");
  // "abaixo de Pernambuco (5,8) e do Brasil (6,1)": sem repetir a palavra.
  const sentido = (t: string | null) => t?.split(" ")[0];
  if (comUf && comBrasil && sentido(comUf) === sentido(comBrasil) && sentido(comUf) !== "igual") comBrasil = comBrasil.replace(/^(acima|abaixo) /, "");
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
