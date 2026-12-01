import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router";
import { describe, expect, it } from "vitest";

import { ProvedorDica, useDica } from "../componentes/Dica";

/** Gráfico mínimo: o mouse em cima mostra a dica, e o clique leva a outra página. */
function Grafico() {
  const dica = useDica();
  const navegar = useNavigate();
  return (
    <button onMouseEnter={(e) => dica.mostrar("Pacaraima", e)} onMouseLeave={dica.esconder} onClick={() => navegar("/municipio/1400456")}>
      mapa
    </button>
  );
}

describe("dica flutuante", () => {
  it("some quando um clique troca de página, mesmo sem o mouse sair do gráfico", async () => {
    const usuario = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/"]}>
        <ProvedorDica>
          <Routes>
            <Route path="/" element={<Grafico />} />
            <Route path="/municipio/:codigo" element={<p>ficha</p>} />
          </Routes>
        </ProvedorDica>
      </MemoryRouter>,
    );

    await usuario.hover(screen.getByRole("button", { name: "mapa" }));
    expect(screen.getByRole("tooltip")).toHaveTextContent("Pacaraima");

    await usuario.click(screen.getByRole("button", { name: "mapa" }));
    expect(screen.getByText("ficha")).toBeInTheDocument();
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });
});
