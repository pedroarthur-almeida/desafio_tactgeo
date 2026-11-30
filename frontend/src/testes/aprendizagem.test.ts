import { describe, expect, it } from "vitest";

import type { LinhaMunicipio, LinhaTrajetoria } from "../api/tipos";
import { pesoDosComponentes, resumirTrajetoria, trajetoriaNaEdicao } from "../hooks/useAprendizagem";
import { escolherTituloDaAprendizagem, tituloDaTrajetoria } from "../paginas/aprendizagem/textos";

const linha = (nota: number, rendimento: number) => ({ nota_media: nota, rendimento }) as LinhaMunicipio;

describe("peso da nota e da aprovação no IDEB", () => {
  it("com aprovação igual em todos, a diferença vem toda da nota", () => {
    const peso = pesoDosComponentes([4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 5.2].map((n) => linha(n, 0.99)))!;
    expect(peso.nota).toBeCloseTo(1);
    expect(peso.aprovacao).toBeCloseTo(0);
  });
  it("precisa de pelo menos 10 municípios", () => {
    expect(pesoDosComponentes([4, 5, 6, 7, 8, 4.5, 5.5, 6.5, 7.5].map((n) => linha(n, 0.95)))).toBeNull();
  });
});

describe("trajetória entre etapas", () => {
  const t = (ai: number, af: number, recorrente = false) =>
    ({ ano: 2025, posicao_anos_iniciais: ai, posicao_anos_finais: af, diferencas: { "2025": af - ai } as Record<string, number>, recorrente }) as LinhaTrajetoria;
  it("conta quem perde e quem ganha posição", () => {
    const r = resumirTrajetoria([t(80, 50), t(30, 60), t(50, 52, true)], 20);
    expect([r.perdem.length, r.ganham.length, r.recorrentes.length]).toEqual([1, 1, 1]);
    expect(r.medianaDaDiferenca).toBe(2);
  });
});

describe("textos da aprendizagem", () => {
  it("não afirma problema nos anos finais quando não há", () => {
    expect(tituloDaTrajetoria("Pernambuco", 0, 3.6)).toBe("Em Pernambuco, os anos finais não ficam para trás");
    expect(tituloDaTrajetoria("Minas Gerais", 81, -2)).toBe("81 municípios perdem posição nos anos finais edição após edição");
  });
});

describe("título da aba Aprendizagem", () => {
  // Pernambuco nos anos iniciais de 2025: 35 de 185 aprovam sem aprender; a nota pesa 93%.
  const base = {
    nome: "Pernambuco",
    municipios: 185,
    aprovaSemAprender: 35,
    parcelasDasUfs: [0.47, 0.46, 0.3, 0.25, 0.22, 0.19, 0.1, 0.09, 0.02, 0],
    parcelaBrasil: 0.12,
    pesoDaNota: 0.93,
    desigualdade: { tipo: "acompanhou" as const, anoInicial: 2005 },
    recorrentes: 0,
  };

  it("sem nada incomum, compara a parcela que aprova sem aprender com a do Brasil", () => {
    expect(escolherTituloDaAprendizagem(base)).toEqual({
      fato: "aprova",
      titulo: "Em Pernambuco, 19% dos municípios aprovam quase todos os alunos sem que aprendam o esperado; no Brasil, 12%.",
    });
  });
  it("parcela entre as três maiores das UFs vem primeiro, com a posição", () => {
    expect(escolherTituloDaAprendizagem({ ...base, nome: "Tocantins", municipios: 100, aprovaSemAprender: 46 }).titulo).toBe(
      "No Tocantins, 46% dos municípios aprovam quase todos os alunos com nota entre as 25% mais baixas do país, a 2ª maior proporção entre as UFs.",
    );
  });
  it("aprovação pesando vira o título quando a nota explica menos de 70%", () => {
    expect(escolherTituloDaAprendizagem({ ...base, pesoDaNota: 0.58 }).titulo).toBe(
      "Em Pernambuco, reprovação e abandono pesam: 42% das diferenças de IDEB vêm da aprovação.",
    );
  });
  it("não repete a mesma frase para todos os estados", () => {
    const titulos = [0.05, 0.12, 0.19].map((p) => escolherTituloDaAprendizagem({ ...base, aprovaSemAprender: Math.round(p * 185) }).titulo);
    expect(new Set(titulos).size).toBe(3);
  });
});

describe("trajetória na edição escolhida", () => {
  const dados = {
    parametros: { rede: "PUBLICA" as const, uf: "PE", edicoes: [2019, 2021, 2023, 2025], perda_relevante: 20, minimo_de_perdas: 3 },
    municipios: [
      {
        municipio: 1,
        municipio_nome: "A",
        uf: "PE",
        ano: 2025,
        posicao_anos_iniciais: 50,
        posicao_anos_finais: 40,
        perdas_recentes: 0,
        edicoes_recentes: 4,
        recorrente: false,
        diferencas: { "2009": -25, "2011": -30, "2013": -22, "2015": -5, "2017": 3, "2019": 1, "2021": 2, "2023": 0, "2025": -10 },
      },
    ],
  };
  it("recalcula a perda recorrente nas quatro edições até a escolhida", () => {
    const em2013 = trajetoriaNaEdicao(dados, 2013)[0]!;
    expect(em2013).toMatchObject({ ano: 2013, perdas_recentes: 3, edicoes_recentes: 3, recorrente: true });
    expect(trajetoriaNaEdicao(dados, 2025)[0]).toMatchObject({ ano: 2025, recorrente: false });
  });
});
