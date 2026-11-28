/**
 * Frases do Panorama montadas a partir dos números. Ficam fora dos componentes para
 * serem testadas e para que nenhuma conclusão seja escrita à mão para um recorte só.
 */

export type Tendencia = "mais que dobrou" | "quase dobrou" | "aumentou" | "ficou estável" | "diminuiu";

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

/** "nos anos iniciais", "nos anos finais", "no ensino médio" (o rótulo já em minúsculas). */
export function naEtapa(etapa: string): string {
  return `${etapa.startsWith("anos") ? "nos" : "no"} ${etapa}`;
}

/** "no Brasil", "na Bahia", "em Pernambuco". */
export function em(nome: string): string {
  const artigo = ARTIGO[nome] ?? "";
  return `${artigo === "o" ? "no" : artigo === "a" ? "na" : "em"} ${nome}`;
}

/** Como a distância entre os municípios do topo e os da base mudou. */
export function tendenciaDaDistancia(inicial: number, final: number): Tendencia {
  const razao = final / inicial;
  if (razao >= 2.2) return "mais que dobrou";
  if (razao >= 1.7) return "quase dobrou";
  if (razao > 1.1) return "aumentou";
  if (razao >= 0.9) return "ficou estável";
  return "diminuiu";
}

/** Sem tendência (poucos municípios para medir a distância), fala só da variação do IDEB. */
export function manchete(nome: string, variacao: number | null, tendencia: Tendencia | null): string {
  if (variacao === null) return `O IDEB ${de(nome)} em números.`;
  if (tendencia === null) {
    if (variacao > 0) return `O IDEB ${de(nome)} subiu desde a última edição.`;
    if (variacao < 0) return `O IDEB ${de(nome)} caiu desde a última edição.`;
    return `O IDEB ${de(nome)} ficou estável.`;
  }
  const cresceu = tendencia !== "ficou estável" && tendencia !== "diminuiu";
  if (variacao > 0 && cresceu) return `O IDEB subiu, mas ${nome} ficou mais desigual.`;
  if (variacao > 0 && tendencia === "diminuiu") return `O IDEB ${de(nome)} subiu, e a distância entre os municípios diminuiu.`;
  if (variacao > 0) return `O IDEB ${de(nome)} subiu, e a distância entre os municípios se manteve.`;
  if (variacao < 0) return `O IDEB ${de(nome)} caiu desde a última edição.`;
  return `O IDEB ${de(nome)} ficou estável.`;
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
