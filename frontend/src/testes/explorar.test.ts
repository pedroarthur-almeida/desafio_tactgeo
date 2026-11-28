import { describe, expect, it } from "vitest";

import { COLUNAS, escalaDaColuna, filtrarEOrdenar, normalizar, paraCsv, posicoes, type LinhaExplorar } from "../hooks/useExplorar";

const linha = (codigo: number, nome: string, extra: Partial<LinhaExplorar> = {}): LinhaExplorar => ({
  municipio: codigo,
  municipio_nome: nome,
  uf: "PE",
  ideb: 5,
  ideb_anterior: null,
  variacao: null,
  variacao_atipica: false,
  nota_media: null,
  rendimento: null,
  aprova_sem_aprender: false,
  populacao: null,
  pib_per_capita: null,
  alunos: null,
  alunos_sem_internet: null,
  variacao_matriculas_regulares: null,
  ideb_esperado_na_uf: null,
  diferenca_do_esperado_na_uf: null,
  pares: [],
  alertas: 0,
  ...extra,
});

const linhas = [
  linha(1, "São José da Coroa Grande", { ideb: 6.1, variacao: 0.4, alertas: 2 }),
  linha(2, "Recife", { ideb: 5.4, variacao: null, diferenca_do_esperado_na_uf: -0.5 }),
  linha(3, "Água Preta", { ideb: 4.8, variacao: -0.3, alertas: 3, diferenca_do_esperado_na_uf: 0.4 }),
];

describe("explorar", () => {
  it("busca sem diferenciar acentos", () => {
    expect(normalizar("São José")).toBe("sao jose");
    expect(filtrarEOrdenar([...linhas], "sao jose", [], { coluna: "ideb", crescente: false }).map((l) => l.municipio)).toEqual([1]);
  });

  it("combina filtros rápidos", () => {
    const r = filtrarEOrdenar([...linhas], "", ["alertas", "acima"], { coluna: "ideb", crescente: false });
    expect(r.map((l) => l.municipio)).toEqual([3]);
  });

  it("ordena nos dois sentidos e deixa os sem valor no fim", () => {
    const desc = filtrarEOrdenar([...linhas], "", [], { coluna: "variacao", crescente: false });
    const asc = filtrarEOrdenar([...linhas], "", [], { coluna: "variacao", crescente: true });
    expect(desc.map((l) => l.municipio)).toEqual([1, 3, 2]);
    expect(asc.map((l) => l.municipio)).toEqual([3, 1, 2]);
  });

  it("ordena por nome em ordem alfabética do português", () => {
    expect(filtrarEOrdenar([...linhas], "", [], { coluna: "nome", crescente: true }).map((l) => l.municipio_nome)).toEqual([
      "Água Preta",
      "Recife",
      "São José da Coroa Grande",
    ]);
  });

  it("divide a posição entre valores iguais", () => {
    const empatadas = [linha(1, "A", { ideb: 7.2 }), linha(2, "B", { ideb: 7.2 }), linha(3, "C", { ideb: 7.1 })];
    expect(posicoes(empatadas, "ideb")).toEqual([1, 1, 3]);
    expect(posicoes(empatadas, "nome")).toEqual([1, 2, 3]);
  });

  it("usa o 98º percentil como escala das barras", () => {
    const muitas = Array.from({ length: 100 }, (_, i) => linha(i, `M${i}`, { ideb: i === 99 ? 1000 : 5 }));
    expect(escalaDaColuna(muitas, COLUNAS.find((c) => c.chave === "ideb")!)).toBe(5);
  });

  it("exporta CSV para Excel em português", () => {
    const csv = paraCsv([linhas[2]!], false);
    expect(csv.startsWith("﻿codigo_ibge;municipio;IDEB;")).toBe(true);
    expect(csv.split("\r\n")[1]).toMatch(/^3;Água Preta;4,8;-0,3;/);
  });
});
