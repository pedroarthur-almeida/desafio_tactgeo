import { describe, expect, it } from "vitest";

import type { FichaMunicipio } from "../api/tipos";
import { evolucao, posicaoNaUf } from "../hooks/useFichaMunicipio";
import { anosAtipicos, leituraDaInternet, semDadoParaOAlerta, textoDaPosicao, tituloDaFicha, valorDoAlerta } from "../paginas/ficha/textos";
import { espalhar } from "../util/rotulos";

const ficha = {
  series: {
    ideb: [
      { etapa: "EM", rede: "PUBLICA", ano: 2023, ideb: 4.0, meta: null },
      { etapa: "EM", rede: "PUBLICA", ano: 2025, ideb: 4.5, meta: null },
      { etapa: "EM", rede: "MUNICIPAL", ano: 2025, ideb: 9.9, meta: null },
    ],
    ideb_referencia: [
      { abrangencia: "UF", etapa: "EM", rede: "ESTADUAL", ano: 2023, ideb: 3.9 },
      { abrangencia: "UF", etapa: "EM", rede: "ESTADUAL", ano: 2025, ideb: 4.2 },
      { abrangencia: "BRASIL", etapa: "EM", rede: "PUBLICA", ano: 2025, ideb: 4.1 },
    ],
  },
} as unknown as FichaMunicipio;

describe("ficha do município", () => {
  it("usa a rede estadual da UF quando a pública não é publicada", () => {
    const { pontos, redeUf } = evolucao(ficha, "EM", "PUBLICA");
    expect(redeUf).toBe("ESTADUAL");
    expect(pontos).toEqual([
      { ano: 2023, municipio: 4.0, uf: 3.9, brasil: null },
      { ano: 2025, municipio: 4.5, uf: 4.2, brasil: 4.1 },
    ]);
  });

  it("divide a posição entre empatados", () => {
    expect(posicaoNaUf([6.1, 5.8, 5.8, 5.0], 5.8)).toBe(2);
    expect(textoDaPosicao(2, 4, 1)).toBe("2º de 4, empatado com outro");
  });

  it("compara com a UF e o Brasil, tratando como igual o que arredonda igual", () => {
    expect(tituloDaFicha("Recife", "anos iniciais", 5.8, { nome: "Pernambuco", ideb: 5.8 }, 6.1)).toBe(
      "Recife tem IDEB 5,8 nos anos iniciais, igual ao de Pernambuco e abaixo do Brasil (6,1).",
    );
    expect(tituloDaFicha("Recife", "anos finais", null, { nome: "Pernambuco", ideb: 4.9 }, 5.0)).toBe(
      "Recife não tem IDEB publicado nos anos finais para esta rede e edição.",
    );
  });

  it("não repete a direção quando UF e Brasil estão do mesmo lado", () => {
    expect(tituloDaFicha("Manari", "anos iniciais", 5.0, { nome: "Pernambuco", ideb: 5.8 }, 6.1)).toBe(
      "Manari tem IDEB 5,0 nos anos iniciais, abaixo de Pernambuco (5,8) e do Brasil (6,1).",
    );
  });

  it("escreve o valor do alerta sem repetir unidade", () => {
    expect(valorDoAlerta("internet", "87%", "% dos alunos")).toBe("87% dos alunos");
    expect(valorDoAlerta("aprova", "5,0", "nota no SAEB")).toBe("nota 5,0 no SAEB");
    expect(valorDoAlerta("esperado", "−0,8", "pontos de IDEB")).toBe("−0,8 pontos de IDEB");
  });

  it("não chama de dentro do limite um alerta sem dado", () => {
    const base = { diferenca_do_esperado_na_uf: null, nota_media: 5, alunos: 100, variacao_matriculas_regulares: -2, variacao: 0.1 };
    expect(semDadoParaOAlerta("esperado", base)).toBe(true);
    expect(semDadoParaOAlerta("aprova", base)).toBe(false);
    expect(semDadoParaOAlerta("anos-finais", base)).toBe(false);
  });

  it("afasta rótulos sobrepostos sem trocar a ordem", () => {
    expect(espalhar([100, 104, 50], 12)).toEqual([100, 112, 50]);
  });
});

describe("cobertura do IDEB", async () => {
  const { situacao } = await import("../hooks/useCobertura");
  const cobertura = {
    parametros: { ano: 2025, uf: "AC" },
    total_municipios: 22,
    minimo_para_distribuicao: 10,
    combinacoes: [
      { etapa: "AF" as const, rede: "MUNICIPAL" as const, municipios: 9 },
      { etapa: "AF" as const, rede: "PUBLICA" as const, municipios: 22 },
      { etapa: "AI" as const, rede: "PUBLICA" as const, municipios: 21 },
    ],
  };

  it("avisa quando faltam municípios e quando são poucos para distribuição", () => {
    expect(situacao(cobertura, "AF", "MUNICIPAL")).toEqual({ municipios: 9, total: 22, suficiente: false, incompleta: true, publica: 22 });
    expect(situacao(cobertura, "AF", "PUBLICA").incompleta).toBe(false);
    // 21 de 22 (95%) não merece aviso.
    expect(situacao(cobertura, "AI", "PUBLICA").incompleta).toBe(false);
    expect(situacao(cobertura, "EM", "MUNICIPAL").municipios).toBe(0);
  });
});

describe("leitura da internet nas escolas", () => {
  const s = (...v: number[]) => v.map((valor, i) => ({ ano: 2021 + i, valor }));
  it("queda depois do pico vem com o ano do pico", () => {
    expect(leituraDaInternet(s(18, 32, 32, 30, 24))).toBe("A parcela caiu de 32% em 2022 para 24% em 2025.");
  });
  it("subida desde o primeiro ano", () => {
    expect(leituraDaInternet(s(40, 52, 58, 66))).toBe("A parcela subiu de 40% em 2021 para 66% em 2024.");
  });
  it("pico isolado fica fora da tendência e ganha aviso", () => {
    expect(anosAtipicos(s(5, 6, 77, 6, 12))).toEqual([2023]);
    expect(leituraDaInternet(s(5, 6, 77, 6, 12))).toBe(
      "A parcela subiu de 5% em 2021 para 12% em 2025. O valor de 2023 (77%) destoa dos anos vizinhos e pode ser erro de declaração ao Censo; a tendência não o considera.",
    );
  });
  it("picos em anos seguidos são oscilação, sem ano marcado", () => {
    // Corupá (SC): 45%, 30%, 90%, 30%, 100%.
    expect(anosAtipicos(s(45, 30, 90, 30, 100))).toEqual([]);
    expect(leituraDaInternet(s(45, 30, 90, 30, 100))).toMatch(/^A parcela sobe e desce muito/);
  });
  it("mudança que se mantém não é pico", () => {
    expect(anosAtipicos(s(20, 60, 65, 70))).toEqual([]);
  });
  it("menos de 5 pontos é estabilidade", () => {
    expect(leituraDaInternet(s(60, 62, 63))).toBe("A parcela pouco mudou desde 2021.");
  });
});
