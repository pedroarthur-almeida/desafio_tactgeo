import { describe, expect, it } from "vitest";

import { comparadoAoBrasil, de, em, leituraDaRenda, manchete, tendenciaDaDistancia } from "../paginas/panorama/textos";
import { comSinal, numero, percentil, regressao } from "../util/formato";

describe("tendência da distância entre municípios", () => {
  it.each([
    [0.94, 1.7, "quase dobrou"],
    [1, 2.4, "mais que dobrou"],
    [2.4, 2.1, "diminuiu"],
    [2, 2.1, "ficou estável"],
    [2.4, 1.8, "diminuiu"],
    [1, 1.3, "aumentou"],
  ])("%s → %s: %s", (inicial, final, esperado) => {
    expect(tendenciaDaDistancia(inicial, final)).toBe(esperado);
  });
});

describe("manchete", () => {
  it("não afirma desigualdade quando ela diminuiu", () => {
    expect(manchete("Pernambuco", 0.5, "diminuiu")).not.toContain("desigual");
  });
  it("aponta o contraste quando o IDEB sobe e a distância cresce", () => {
    expect(manchete("Pernambuco", 0.5, "quase dobrou")).toBe("O IDEB subiu, mas Pernambuco ficou mais desigual.");
  });
  it("reconhece queda", () => {
    expect(manchete("Pernambuco", -0.2, "aumentou")).toContain("caiu");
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
    expect(manchete("Brasil", 0.4, "diminuiu")).toBe("O IDEB do Brasil subiu, e a distância entre os municípios diminuiu.");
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
