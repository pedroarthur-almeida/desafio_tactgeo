import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Paginacao } from "../componentes/Paginacao";

describe("ir para a página", () => {
  it("leva direto à página digitada e encaixa números fora do intervalo", async () => {
    const usuario = userEvent.setup();
    const aoMudar = vi.fn();
    render(<Paginacao pagina={1} total={3445} porPagina={25} aoMudar={aoMudar} />);

    const campo = screen.getByRole("spinbutton", { name: "Ir para a página" });
    await usuario.type(campo, "60{Enter}");
    expect(aoMudar).toHaveBeenLastCalledWith(60);
    expect(campo).toHaveValue(null);

    await usuario.type(campo, "999");
    await usuario.click(screen.getByRole("button", { name: "Ir" }));
    expect(aoMudar).toHaveBeenLastCalledWith(138);
  });

  it("some quando todas as páginas já aparecem", () => {
    render(<Paginacao pagina={1} total={75} porPagina={25} aoMudar={() => {}} />);
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
  });
});
