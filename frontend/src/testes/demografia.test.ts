import { describe, expect, it } from "vitest";

import type { EvolucaoMatriculas, PontoMatriculas, Porte } from "../api/tipos";
import { base100, cascata, resumirMatriculas, saldoPorPorte } from "../hooks/useDemografia";
import { tituloDaCascata, tituloDaDemografia, tituloDosPortes, textoDaCascata } from "../paginas/demografia/textos";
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

const porte = (chave: string, pub: [number, number], pri: [number, number], municipios = 10): Porte => ({
  porte: chave,
  rotulo: chave,
  municipios,
  publica_inicial: pub[0],
  publica_final: pub[1],
  privada_inicial: pri[0],
  privada_final: pri[1],
  variacao_publica: null,
  variacao_privada: null,
  participacao_privada: null,
});

const dados: EvolucaoMatriculas = {
  parametros: { uf: "PE", ano_inicial: 2021, ano_final: 2025, ano_populacao_porte: 2022 },
  serie: [pe2021, pe2025],
  brasil: [pe2021, pe2025],
  portes: [porte("ate_10_mil", [32489, 30659], [723, 834]), porte("500_mil_ou_mais", [253858, 242726], [136180, 160796], 2)],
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
    expect(tituloDaCascata(r)).toBe("Sem a EJA, as matrículas ficam estáveis: a educação infantil cresce e o ensino fundamental encolhe");
    expect(textoDaCascata(r)).toContain("A EJA perdeu 49,5 mil, 30% do que tinha em 2021.");
  });

  it("chama de estável uma variação do ensino regular abaixo de 1%", () => {
    const fim = { ...pe2025, infantil: pe2021.infantil, fundamental: pe2021.fundamental - 5000 };
    const r = resumirMatriculas({ ...dados, serie: [pe2021, fim] });
    expect(tituloDaCascata(r)).toBe("Sem a EJA, as matrículas do ensino regular ficam estáveis");
  });

  it("escreve o título com a maior perda e o maior ganho", () => {
    expect(tituloDaDemografia("Pernambuco", resumirMatriculas(dados))).toBe(
      "Em Pernambuco, a EJA perdeu 30% das matrículas desde 2021, e a educação infantil ganhou 22%.",
    );
  });
});

describe("redes e porte", () => {
  it("põe a série em base 100", () => {
    expect(base100([200, 210, 190])).toEqual([100, 105, 95]);
  });

  it("calcula a contribuição de cada rede sobre o total do porte", () => {
    const [pequeno] = saldoPorPorte(dados.portes);
    const base = 32489 + 723;
    expect(pequeno!.contribuicaoPublica).toBeCloseTo((100 * (30659 - 32489)) / base, 6);
    expect(pequeno!.saldo).toBeCloseTo(pequeno!.contribuicaoPublica + pequeno!.contribuicaoPrivada, 9);
  });

  it("reconhece troca de rede nas grandes e encolhimento nas pequenas", () => {
    expect(tituloDosPortes(saldoPorPorte(dados.portes))).toBe("Nas cidades grandes, os alunos trocam de rede; nas pequenas, a escola encolhe");
  });

  it("não chama de diferença o que é ritmo parecido", () => {
    const portes = saldoPorPorte([porte("ate_10_mil", [1000, 965], [10, 10]), porte("500_mil_ou_mais", [1000, 970], [10, 10])]);
    expect(tituloDosPortes(portes)).toBe("Municípios pequenos e grandes perdem matrículas em ritmo parecido");
  });

  it("não tira conclusão de um porte com um município só", () => {
    const portes = saldoPorPorte([dados.portes[0]!, { ...dados.portes[1]!, municipios: 1 }]);
    expect(tituloDosPortes(portes)).toBe("Como cada rede variou conforme o porte do município");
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
