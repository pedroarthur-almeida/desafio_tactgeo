import { describe, expect, it } from "vitest";

import { comparadoAVariacaoDoBrasil, escolherManchete, leituraDaDesigualdade, type FatosDoRecorte } from "../paginas/panorama/manchete";
import { comparadoAoBrasil, de, em, leituraDaRenda, sujeito } from "../paginas/panorama/textos";
import { comSinal, numero, percentil, regressao } from "../util/formato";

// Pernambuco, anos iniciais, rede pública: 2005 e 2025.
const pe2005 = { ano: 2005, p10: 2.4, mediana: 2.8, amplitude: 0.94 };
const pe2025 = { ano: 2025, p10: 5.0, mediana: 5.8, amplitude: 1.7 };

describe("leitura da desigualdade", () => {
  it("distância que cresce em pontos, mas cai em proporção da mediana, não é mais desigualdade", () => {
    const l = leituraDaDesigualdade(pe2005, pe2025);
    expect(l.tipo).toBe("acompanhou");
    expect(l.proporcao[1]).toBeLessThan(l.proporcao[0]);
  });
  it("mais desigual só quando cresce nas duas medidas", () => {
    expect(leituraDaDesigualdade(pe2005, { ...pe2025, amplitude: 2.6 }).tipo).toBe("mais");
  });
  it("menos desigual quando a distância cai em pontos", () => {
    expect(leituraDaDesigualdade({ ano: 2005, p10: 2, mediana: 3.6, amplitude: 2.4 }, { ano: 2025, p10: 5, mediana: 6.2, amplitude: 2.1 }).tipo).toBe("menos");
  });
});

const base: FatosDoRecorte = {
  nome: "Pernambuco",
  etapa: "anos iniciais",
  ano: 2025,
  ideb: 5.8,
  variacao: 0.5,
  brasil: 6.1,
  variacaoBrasil: 0.4,
  posicao: { lugar: 17, total: 27, empatadas: ["RJ", "TO"] },
  posicaoDaVariacao: { deCima: 8, deBaixo: 19, empatadas: 4 },
  internet: { recorte: 47.9, brasil: 40.4 },
  desigualdade: leituraDaDesigualdade(pe2005, pe2025),
};

describe("manchete", () => {
  it("sem nada incomum, compara a variação com a do Brasil e não fala em desigualdade", () => {
    const m = escolherManchete(base);
    expect(m).toBe("O IDEB de Pernambuco subiu 0,5 ponto desde 2023, mais que o Brasil (+0,4).");
    expect(m).not.toContain("desigual");
  });
  it("compara a variação com a do Brasil respeitando a direção", () => {
    expect(comparadoAVariacaoDoBrasil(0, -0.2)).toBe("enquanto o do Brasil caiu 0,2 ponto");
    expect(comparadoAVariacaoDoBrasil(-0.3, -0.1)).toBe("mais que o Brasil (−0,1)");
    expect(comparadoAVariacaoDoBrasil(0.2, 0)).toBe("enquanto o do Brasil ficou estável");
    expect(comparadoAVariacaoDoBrasil(0.5, 0.4)).toBe("mais que o Brasil (+0,4)");
  });
  it("posição entre as três primeiras vem primeiro, com artigo e empate", () => {
    expect(escolherManchete({ ...base, nome: "Ceará", posicao: { lugar: 2, total: 27, empatadas: [] } })).toBe(
      "O Ceará tem o 2º maior IDEB do país nos anos iniciais.",
    );
    expect(escolherManchete({ ...base, nome: "São Paulo", posicao: { lugar: 3, total: 27, empatadas: ["SC"] } })).toBe(
      "São Paulo tem o 3º maior IDEB do país nos anos iniciais, empatado com SC.",
    );
  });
  it("variação empatada com muitas UFs não vira destaque", () => {
    const m = escolherManchete({ ...base, variacao: 0.3, posicaoDaVariacao: { deCima: 16, deBaixo: 2, empatadas: 10 } });
    expect(m).not.toContain("menor alta");
  });
  it("internet só quando a diferença para o país passa de 10 pontos", () => {
    expect(escolherManchete({ ...base, variacao: 0.4, internet: { recorte: 62, brasil: 40 } })).toBe(
      "Em Pernambuco, 62% dos alunos da rede pública estudam em escolas sem internet para os alunos, contra 40% no país.",
    );
  });
  it("no Brasil, fala da desigualdade quando ela mudou de verdade", () => {
    const desigualdade = leituraDaDesigualdade({ ano: 2005, p10: 2, mediana: 3.6, amplitude: 2.4 }, { ano: 2025, p10: 5, mediana: 6.2, amplitude: 2.1 });
    expect(escolherManchete({ ...base, nome: "Brasil", posicao: null, posicaoDaVariacao: null, internet: null, desigualdade })).toBe(
      "No Brasil, a distância entre os municípios diminuiu desde 2005.",
    );
  });
});

describe("leitura da relação entre renda e IDEB", () => {
  it("correlação fraca não vira afirmação de efeito", () => {
    expect(leituraDaRenda("Pernambuco", -0.1)).toBe("Em Pernambuco, ser mais rico quase não muda o IDEB");
  });
  it("correlação moderada positiva", () => {
    expect(leituraDaRenda("Brasil", 0.45)).toContain("tendem a ter IDEB maior");
  });
});

describe("formatação", () => {
  it("usa vírgula decimal e o sinal de menos tipográfico", () => {
    expect(numero(-0.1, 2)).toBe("−0,10");
    expect(numero(1580128)).toBe("1.580.128");
    expect(comSinal(0.5)).toBe("+0,5");
    expect(comSinal(-0.2)).toBe("−0,2");
  });
  it("percentil com interpolação linear, igual ao do backend", () => {
    expect(percentil([5.2, 5.8, 7.4], 0.1)).toBeCloseTo(5.32);
    expect(percentil([5.2, 5.8, 7.4], 0.9)).toBeCloseTo(7.08);
  });
  it("regressão e correlação", () => {
    const resultado = regressao([1, 2, 3, 4], [2, 4, 6, 8])!;
    expect(resultado.inclinacao).toBeCloseTo(2);
    expect(resultado.r).toBeCloseTo(1);
  });
});

describe("nomes dos recortes", () => {
  it("usa o artigo certo de cada UF e do Brasil", () => {
    expect(de("Brasil")).toBe("do Brasil");
    expect(de("Bahia")).toBe("da Bahia");
    expect(de("Pernambuco")).toBe("de Pernambuco");
    expect(em("Ceará")).toBe("no Ceará");
    expect(sujeito("Bahia")).toBe("A Bahia");
    expect(sujeito("Pernambuco")).toBe("Pernambuco");
    expect(leituraDaRenda("Bahia", 0.1)).toBe("Na Bahia, ser mais rico quase não muda o IDEB");
  });
  it("trata o empate com o Brasil", () => {
    expect(comparadoAoBrasil(4.3, 4.3)).toBe("igual ao do Brasil");
    expect(comparadoAoBrasil(5.8, 6.1)).toBe("abaixo do Brasil");
  });
});

describe("preposição da etapa", async () => {
  const { naEtapa } = await import("../paginas/panorama/textos");
  it("usa o plural só para os anos iniciais e finais", () => {
    expect(naEtapa("anos finais")).toBe("nos anos finais");
    expect(naEtapa("ensino médio")).toBe("no ensino médio");
  });
});

describe("concentração dos alunos sem internet", async () => {
  const { concentracao } = await import("../componentes/graficos/calculos");
  const m = (municipio: number, alunos: number, semInternet: number) =>
    ({ municipio, municipio_nome: `M${municipio}`, alunos, alunos_sem_internet: semInternet }) as Parameters<typeof concentracao>[0][number];
  it("compara com a concentração de todos os alunos e aponta a maior proporção", () => {
    const c = concentracao([m(1, 1000, 200), m(2, 400, 300), m(3, 100, 90), m(4, 100, 10)]);
    expect(c.metade).toBe(1); // 300 de 600 já é metade
    expect(c.metadeDosAlunos).toBe(1); // 1000 de 1600
    expect(c.maiorProporcao?.municipio).toBe(2); // 75% sem internet
  });
});
