import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Seletor } from "../componentes/Seletor";

const OPCOES = [
  { valor: "AI", rotulo: "Anos iniciais" },
  { valor: "AF", rotulo: "Anos finais", detalhe: "9 de 22" },
  { valor: "EM", rotulo: "Ensino médio" },
];

describe("seletor dos filtros", () => {
  it("abre a lista, navega pelas setas e escolhe com Enter", async () => {
    const usuario = userEvent.setup();
    const aoMudar = vi.fn();
    render(<Seletor rotulo="Etapa" valor="AI" opcoes={OPCOES} aoMudar={aoMudar} />);

    await usuario.click(screen.getByRole("button", { name: /Etapa/ }));
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Anos iniciais" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("option", { name: /Anos finais/ })).toHaveTextContent("9 de 22");

    await usuario.keyboard("{ArrowDown}{Enter}");
    expect(aoMudar).toHaveBeenCalledWith("AF");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("fecha com Esc sem mudar e pula pela inicial da opção", async () => {
    const usuario = userEvent.setup();
    const aoMudar = vi.fn();
    render(<Seletor rotulo="Etapa" valor="AI" opcoes={OPCOES} aoMudar={aoMudar} />);

    await usuario.click(screen.getByRole("button", { name: /Etapa/ }));
    await usuario.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(aoMudar).not.toHaveBeenCalled();

    await usuario.click(screen.getByRole("button", { name: /Etapa/ }));
    await usuario.keyboard("e{Enter}");
    expect(aoMudar).toHaveBeenCalledWith("EM");
  });

  it("no modo nativo, é um select comum", async () => {
    const usuario = userEvent.setup();
    const aoMudar = vi.fn();
    render(<Seletor nativo rotulo="Etapa" valor="AI" opcoes={OPCOES} aoMudar={aoMudar} />);

    await usuario.selectOptions(screen.getByRole("combobox"), "EM");
    expect(aoMudar).toHaveBeenCalledWith("EM");
  });
});
