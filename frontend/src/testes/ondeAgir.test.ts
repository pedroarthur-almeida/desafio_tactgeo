import { describe, expect, it } from "vitest";

import type { LinhaMunicipio } from "../api/tipos";
import { ALERTAS, reunirAlertas } from "../hooks/useOndeAgir";

const base = {
  diferenca_do_esperado_na_uf: 0,
  aprova_sem_aprender: false,
  nota_media: 6,
  alunos: 1000,
  alunos_sem_internet: 0,
  variacao_matriculas_regulares: 0,
  variacao_atipica: false,
  variacao: 0.1,
} as unknown as LinhaMunicipio;
const m = (municipio: number, extra: Partial<LinhaMunicipio>) => ({ ...base, municipio, municipio_nome: String(municipio), ...extra }) as LinhaMunicipio;
const contexto = { recorrentes: new Set<number>(), limiteNota: 5.7 };

describe("alertas de Onde agir", () => {
  it("agrupa pelo número de alertas e, dentro do grupo, ordena pela gravidade", () => {
    const linhas = reunirAlertas(
      [
        m(1, { diferenca_do_esperado_na_uf: -0.4, alunos_sem_internet: 550 }),
        m(2, { diferenca_do_esperado_na_uf: -1.2, alunos_sem_internet: 950 }),
        m(3, {}),
        m(4, { variacao_atipica: true, variacao: 2.3 }),
      ],
      contexto,
    );
    expect(linhas.map((l) => [l.municipio.municipio, l.total])).toEqual([
      [2, 2],
      [1, 2],
      [4, 1],
      [3, 0],
    ]);
  });
  it("gravidade cresce com a distância do limite", () => {
    const i = ALERTAS.findIndex((a) => a.chave === "internet");
    const leve = ALERTAS[i]!.avaliar(m(1, { alunos_sem_internet: 550 }), contexto)!;
    const grave = ALERTAS[i]!.avaliar(m(2, { alunos_sem_internet: 950 }), contexto)!;
    expect(leve.texto).toBe("55%");
    expect(grave.gravidade).toBeGreaterThan(leve.gravidade);
    expect(ALERTAS[i]!.avaliar(m(3, { alunos_sem_internet: 100 }), contexto)).toBeNull();
  });
  it("fora do limite, a célula traz o valor do município; sem o dado, nulo", () => {
    const [linha] = reunirAlertas([m(1, { diferenca_do_esperado_na_uf: -0.1, alunos_sem_internet: 320, variacao_matriculas_regulares: null })], {
      ...contexto,
      comTrajetoria: new Set([1]),
    });
    expect(linha!.total).toBe(0);
    expect(linha!.valores).toEqual(["−0,1", "6,0", "32%", null, "+0,1", "não"]);
    // Sem a passagem para os anos finais calculada, "não" seria afirmar o que não se sabe.
    expect(reunirAlertas([m(2, {})], contexto)[0]!.valores.at(-1)).toBeNull();
  });
});
