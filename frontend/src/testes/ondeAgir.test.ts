import { describe, expect, it } from "vitest";

import type { LinhaMunicipio } from "../api/tipos";
import { classificar } from "../hooks/useOndeAgir";

const m = (municipio: number, dif: number, alunos: number, sem: number) =>
  ({ municipio, municipio_nome: String(municipio), diferenca_do_esperado_na_uf: dif, alunos, alunos_sem_internet: sem }) as LinhaMunicipio;

describe("prioridades de Onde agir", () => {
  const r = classificar([m(1, -0.5, 1000, 800), m(2, -0.5, 1000, 100), m(3, 0.4, 1000, 900), m(4, -1, 5000, 2600), m(5, 1.2, 300, 0)]);
  it("prioriza só quem soma as duas necessidades, do maior número de alunos sem internet ao menor", () => {
    expect(r.prioritarios.map((l) => l.municipio)).toEqual([4, 1]);
    expect(r.semInternetPrioritarios).toBe(3400);
  });
  it("referências são os que mais superam o esperado", () => {
    expect(r.referencias.map((l) => l.municipio)).toEqual([5, 3]);
  });
});
