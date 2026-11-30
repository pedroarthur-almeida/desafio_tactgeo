import { describe, expect, it } from "vitest";

import type { EvolucaoMatriculas, PontoMatriculas } from "../api/tipos";
import { cascata, resumirMatriculas } from "../hooks/useMatriculasDoRecorte";
import { textoDaCascata, textoDasRedes, tituloDaCascata } from "../paginas/condicoes/textos";
import { deltaAbreviado, marcasDoEixo } from "../util/formato";

// Números de Pernambuco, 2021 e 2025 (todas as redes).
const pe2021: PontoMatriculas = {
  ano: 2021,
  infantil: 296637,
  fundamental: 1249850,
  medio: 341641,
  eja: 166106,
  profissional: 114547,
  escolas: 8178,
  docentes: 102641,
  regular_publica: 1482201,
  regular_privada: 405927,
};
const pe2025: PontoMatriculas = {
  ano: 2025,
  infantil: 362231,
  fundamental: 1205198,
  medio: 339537,
  eja: 116631,
  profissional: 116976,
  escolas: 7968,
  docentes: 110299,
  regular_publica: 1445126,
  regular_privada: 461840,
};

const dados: EvolucaoMatriculas = {
  parametros: { uf: "PE", ano_inicial: 2021, ano_final: 2025, ano_populacao_porte: 2022 },
  serie: [pe2021, pe2025],
  brasil: [pe2021, pe2025],
  portes: [],
  municipios: [],
};

describe("cascata das matrículas", () => {
  it("acumula as etapas sem contar a educação profissional", () => {
    const degraus = cascata(pe2021, pe2025);
    expect(degraus.map((d) => d.chave)).toEqual(["infantil", "fundamental", "medio", "eja"]);
    expect(degraus[0]).toMatchObject({ delta: 65594, de: 0, ate: 65594 });
    expect(degraus[3]!.ate).toBe(65594 - 44652 - 2104 - 49475);
  });

  it("separa o ensino regular da EJA", () => {
    const r = resumirMatriculas(dados);
    expect(r.deltaRegular).toBe(18838);
    expect(r.variacaoRegular).toBeCloseTo(1.0, 1);
    expect(tituloDaCascata(r)).toBe("Sem a EJA, as matrículas ficam estáveis (+1,0%): a educação infantil cresce 22% e o ensino fundamental encolhe 3,6%");
    expect(textoDaCascata(r)).toContain("A EJA perdeu 49,5 mil, 30% do que tinha em 2021.");
  });

  it("chama de estável uma variação do ensino regular abaixo de 1%", () => {
    const fim = { ...pe2025, infantil: pe2021.infantil, fundamental: pe2021.fundamental - 5000 };
    const r = resumirMatriculas({ ...dados, serie: [pe2021, fim] });
    expect(tituloDaCascata(r)).toMatch(/^Sem a EJA, as matrículas do ensino regular ficam estáveis \(/);
  });
});

describe("redes", () => {
  it("diz a participação da rede privada e aponta a troca de rede só quando ela acontece", () => {
    const r = resumirMatriculas(dados);
    expect(textoDasRedes("Pernambuco", r, false)).toBe(
      "A rede privada passou de 21,5% para 24,2% das matrículas do ensino regular em Pernambuco. A privada ganhou alunos enquanto a pública perdia: parte da queda pode ser troca de rede, e não falta de crianças.",
    );
  });
});

describe("formatação", () => {
  it("abrevia variações com sinal", () => {
    expect(deltaAbreviado(65594)).toBe("+65,6 mil");
    expect(deltaAbreviado(-710253)).toBe("−710 mil");
    expect(deltaAbreviado(-1_295_518)).toBe("−1,30 mi");
    expect(deltaAbreviado(111)).toBe("+111");
  });

  it("gera marcas redondas que cobrem o intervalo", () => {
    expect(marcasDoEixo(-49475, 65594, 4)).toEqual([-50000, 0, 50000, 100000]);
  });
});
