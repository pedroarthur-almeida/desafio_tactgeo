/**
 * Frases do Panorama montadas a partir dos números. Ficam fora dos componentes para
 * serem testadas e para que nenhuma conclusão seja escrita à mão para um recorte só.
 */

/** Artigo de cada recorte: "do Ceará", "da Bahia", "de Pernambuco", "do Brasil". */
const ARTIGO: Record<string, "o" | "a" | ""> = {
  Brasil: "o",
  Acre: "o",
  Amapá: "o",
  Amazonas: "o",
  Ceará: "o",
  "Distrito Federal": "o",
  "Espírito Santo": "o",
  Maranhão: "o",
  "Mato Grosso": "o",
  "Mato Grosso do Sul": "o",
  Pará: "o",
  Paraná: "o",
  Piauí: "o",
  "Rio de Janeiro": "o",
  "Rio Grande do Norte": "o",
  "Rio Grande do Sul": "o",
  Tocantins: "o",
  Bahia: "a",
  Paraíba: "a",
};

/** "do Brasil", "da Bahia", "de Pernambuco". */
export function de(nome: string): string {
  const artigo = ARTIGO[nome] ?? "";
  return `${artigo === "o" ? "do" : artigo === "a" ? "da" : "de"} ${nome}`;
}

/** Nome como sujeito da frase, com artigo: "O Ceará", "A Bahia", "Pernambuco". */
export function sujeito(nome: string): string {
  const artigo = ARTIGO[nome] ?? "";
  return artigo ? `${artigo.toUpperCase()} ${nome}` : nome;
}

/** "nos anos iniciais", "nos anos finais", "no ensino médio" (o rótulo já em minúsculas). */
export function naEtapa(etapa: string): string {
  return `${etapa.startsWith("anos") ? "nos" : "no"} ${etapa}`;
}

/** "no Brasil", "na Bahia", "em Pernambuco". */
export function em(nome: string): string {
  const artigo = ARTIGO[nome] ?? "";
  return `${artigo === "o" ? "no" : artigo === "a" ? "na" : "em"} ${nome}`;
}

/** Comparação com o Brasil, tratando o empate. */
export function comparadoAoBrasil(valor: number, brasil: number): string {
  const diferenca = Math.round((valor - brasil) * 10) / 10;
  if (diferenca === 0) return "igual ao do Brasil";
  return diferenca > 0 ? "acima do Brasil" : "abaixo do Brasil";
}

/** Leitura da correlação entre renda e IDEB, sem sugerir causa. */
export function leituraDaRenda(nome: string, r: number): string {
  const forca = Math.abs(r);
  const lugar = em(nome).replace(/^./, (c) => c.toUpperCase());
  if (forca < 0.2) return `${lugar}, ser mais rico quase não muda o IDEB`;
  if (forca < 0.4) return `${lugar}, a riqueza explica pouco do IDEB`;
  return r > 0 ? `${lugar}, municípios mais ricos tendem a ter IDEB maior` : `${lugar}, municípios mais ricos tendem a ter IDEB menor`;
}
