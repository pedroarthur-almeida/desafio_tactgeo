import { Route, Routes } from "react-router";

import { BarraLateral, TopoMovel } from "./componentes/BarraLateral";
import { ProvedorDica } from "./componentes/Dica";
import { Demografia } from "./paginas/Demografia";
import { Diagnostico } from "./paginas/Diagnostico";
import { EmConstrucao } from "./paginas/EmConstrucao";
import { Explorar } from "./paginas/Explorar";
import { Ficha } from "./paginas/Ficha";
import { OndeAgir } from "./paginas/OndeAgir";
import { Panorama } from "./paginas/Panorama";
import { useTema } from "./tema";

export function App() {
  const [tema, alternarTema] = useTema();
  return (
    <ProvedorDica>
      <div className="app">
        <BarraLateral tema={tema} alternarTema={alternarTema} />
        <div className="conteudo">
          <TopoMovel tema={tema} alternarTema={alternarTema} />
          <main id="conteudo">
            <Routes>
              <Route index element={<Panorama />} />
              <Route path="diagnostico" element={<Diagnostico />} />
              <Route path="onde-agir" element={<OndeAgir />} />
              <Route path="demografia" element={<Demografia />} />
              <Route path="explorar" element={<Explorar />} />
              <Route path="municipio/:codigo" element={<Ficha />} />
              <Route path="*" element={<EmConstrucao titulo="Página não encontrada" />} />
            </Routes>
          </main>
        </div>
      </div>
    </ProvedorDica>
  );
}
