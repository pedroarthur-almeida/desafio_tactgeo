import { describe, expect, it } from "vitest";

import type { LinhaMunicipio, LinhaTrajetoria } from "../api/tipos";
import { pesoDosComponentes, resumirTrajetoria } from "../hooks/useDiagnostico";
import { tituloDaTrajetoria, tituloDoDiagnostico } from "../paginas/diagnostico/textos";

const linha = (nota: number, rendimento: number) => ({ nota_media: nota, rendimento }) as LinhaMunicipio;

describe("peso da nota e da aprovação no IDEB", () => {
  it("com aprovação igual em todos, a diferença vem toda da nota", () => {
    const peso = pesoDosComponentes([linha(4, 0.99), linha(5, 0.99), linha(6, 0.99), linha(7, 0.99), linha(5.5, 0.99)])!;
    expect(peso.nota).toBeCloseTo(1);
    expect(peso.aprovacao).toBeCloseTo(0);
  });
  it("precisa de dados suficientes", () => {
    expect(pesoDosComponentes([linha(5, 0.9)])).toBeNull();
  });
});

describe("trajetória entre etapas", () => {
  const t = (ai: number, af: number, recorrente = false) =>
    ({ ano: 2025, posicao_anos_iniciais: ai, posicao_anos_finais: af, recorrente }) as LinhaTrajetoria;
  it("conta quem perde e quem ganha posição", () => {
    const r = resumirTrajetoria([t(80, 50), t(30, 60), t(50, 52, true)], 20);
    expect([r.perdem.length, r.ganham.length, r.recorrentes.length]).toEqual([1, 1, 1]);
    expect(r.medianaDaDiferenca).toBe(2);
  });
});

describe("textos do diagnóstico", () => {
  it("não afirma problema nos anos finais quando não há", () => {
    expect(tituloDaTrajetoria("Pernambuco", 0, 3.6)).toBe("Em Pernambuco, os anos finais não ficam para trás");
    expect(tituloDaTrajetoria("Minas Gerais", 81, -2)).toBe("81 municípios perdem posição nos anos finais edição após edição");
  });
  it("título conforme o peso da nota", () => {
    expect(tituloDoDiagnostico("Bahia", 0.9)).toBe("Na Bahia, o que separa os municípios é a aprendizagem, não a aprovação.");
  });
});
