import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { LinhaExplorar } from "../hooks/useExplorar";

const linha = (codigo: number, nome: string, extra: Partial<LinhaExplorar> = {}): LinhaExplorar => ({
  municipio: codigo,
  municipio_nome: nome,
  uf: "PE",
  ideb: 5,
  ideb_anterior: 4.8,
  variacao: 0.2,
  variacao_atipica: false,
  nota_media: 5.5,
  rendimento: 0.95,
  aprova_sem_aprender: false,
  populacao: 10000,
  pib_per_capita: 12000,
  alunos: 1000,
  alunos_sem_internet: 100,
  variacao_matriculas_regulares: -2,
  ideb_esperado_na_uf: 5,
  diferenca_do_esperado_na_uf: 0,
  pares: [],
  alertas: 0,
  ...extra,
});

const LINHAS = [
  linha(1, "São José do Egito", { ideb: 6.1, diferenca_do_esperado_na_uf: 0.5 }),
  linha(2, "Recife", { ideb: 5.4, alertas: 2, diferenca_do_esperado_na_uf: -0.4 }),
  linha(3, "Água Preta", { ideb: 4.8, alertas: 3, diferenca_do_esperado_na_uf: -0.6 }),
  linha(4, "Olinda", { ideb: 5.4 }),
  // Com menos de 10 municípios, alertas e comparação por riqueza saem da tabela (como no Onde agir).
  ...Array.from({ length: 6 }, (_, i) => linha(10 + i, `Município ${i + 1}`, { ideb: 4 })),
];

vi.mock("../api/consultas", () => ({
  useResumo: () => ({ data: { recorte: { nome: "Pernambuco" } } }),
  useCobertura: () => ({ data: undefined }),
  useTabela: () => ({ data: { parametros: { ano_censo: 2025, ano_pib_per_capita: 2022 }, municipios: [] } }),
}));

vi.mock("../hooks/useExplorar", async (original) => ({
  ...(await original<typeof import("../hooks/useExplorar")>()),
  useExplorar: () => ({ carregando: false, erro: null, linhas: LINHAS }),
}));

vi.mock("../componentes/PainelMunicipio", () => ({
  PainelMunicipio: ({ municipio }: { municipio: { municipio_nome: string } | null }) =>
    municipio ? <div role="dialog">{municipio.municipio_nome}</div> : null,
}));

const { Explorar } = await import("../paginas/Explorar");

const nomes = () =>
  within(screen.getByRole("table"))
    .getAllByRole("rowheader")
    .map((c) => c.textContent);

function abrir() {
  render(
    <MemoryRouter initialEntries={["/explorar?uf=PE"]}>
      <Explorar />
    </MemoryRouter>,
  );
}

describe("página Explorar", () => {
  afterEach(cleanup);
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => "blob:teste");
    URL.revokeObjectURL = vi.fn();
  });

  it("começa ordenada pelo IDEB, com empate dividindo a posição", () => {
    abrir();
    expect(nomes().slice(0, 4)).toEqual(["São José do Egito", "Olinda", "Recife", "Água Preta"]);
    const posicoes = within(screen.getByRole("table"))
      .getAllByRole("row")
      .slice(1, 5)
      .map((r) => r.querySelector(".pos")?.textContent);
    expect(posicoes).toEqual(["1", "2", "2", "4"]);
  });

  it("busca sem acento e combina filtros", async () => {
    const usuario = userEvent.setup();
    abrir();
    await usuario.type(screen.getByPlaceholderText("Buscar município"), "agua");
    expect(nomes()).toEqual(["Água Preta"]);
    await usuario.clear(screen.getByPlaceholderText("Buscar município"));

    await usuario.click(screen.getByRole("button", { name: "Dois alertas ou mais" }));
    expect(nomes()).toEqual(["Recife", "Água Preta"]);
    await usuario.click(screen.getByRole("button", { name: "Abaixo da mesma riqueza" }));
    expect(nomes()).toEqual(["Recife", "Água Preta"]);
    await usuario.click(screen.getByRole("button", { name: "Acima da mesma riqueza" }));
    expect(screen.getByText("Nenhum município com esses filtros.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Exportar CSV" })).toBeDisabled();
  });

  it("inverte a ordem ao clicar de novo na coluna", async () => {
    const usuario = userEvent.setup();
    abrir();
    await usuario.click(screen.getByRole("button", { name: /Alertas/ }));
    expect(nomes()[0]).toBe("Água Preta");
    await usuario.click(screen.getByRole("button", { name: /Alertas/ }));
    expect(nomes()[nomes().length - 1]).toBe("Água Preta");
  });

  it("abre o município ao clicar na linha", async () => {
    const usuario = userEvent.setup();
    abrir();
    await usuario.click(screen.getByRole("rowheader", { name: "Recife" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Recife");
  });

  it("com menos de 10 municípios, sem alertas nem comparação por riqueza", () => {
    LINHAS.splice(4);
    try {
      abrir();
      expect(screen.queryByRole("button", { name: "Dois alertas ou mais" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Alertas/ })).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Acima da mesma riqueza" })).toBeInTheDocument();
    } finally {
      LINHAS.push(...Array.from({ length: 6 }, (_, i) => linha(10 + i, `Município ${i + 1}`, { ideb: 4 })));
    }
  });

  it("exporta só as linhas filtradas", async () => {
    const usuario = userEvent.setup();
    abrir();
    await usuario.click(screen.getByRole("button", { name: "Dois alertas ou mais" }));
    await usuario.click(screen.getByRole("button", { name: "Exportar CSV" }));
    const blob = vi.mocked(URL.createObjectURL).mock.calls[0]![0] as Blob;
    const linhasCsv = (await blob.text()).trim().split("\r\n");
    expect(linhasCsv).toHaveLength(3);
    expect(linhasCsv.slice(1).map((l) => l.split(";")[1])).toEqual(["Recife", "Água Preta"]);
  });
});
