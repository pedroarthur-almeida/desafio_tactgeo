import { Navigate, Route, Routes, useLocation } from "react-router";

import { BarraLateral, TopoMovel } from "./componentes/BarraLateral";
import { ProvedorDica } from "./componentes/Dica";
import { EsperaPelosDados } from "./componentes/EsperaPelosDados";
import { Aprendizagem } from "./paginas/Aprendizagem";
import { Condicoes } from "./paginas/Condicoes";
import { Explorar } from "./paginas/Explorar";
import { Ficha } from "./paginas/Ficha";
import { NaoEncontrada } from "./paginas/NaoEncontrada";
import { OndeAgir } from "./paginas/OndeAgir";
import { Sobre } from "./paginas/Sobre";
import { VisaoGeral } from "./paginas/VisaoGeral";
import { useTema } from "./tema";

/** Endereço antigo de uma aba: leva ao novo, com os mesmos filtros. */
function Redirecionar({ para }: { para: string }) {
  const { search } = useLocation();
  return <Navigate to={{ pathname: para, search }} replace />;
}

export function App() {
  const [tema, alternarTema] = useTema();
  return (
    <ProvedorDica>
      <div className="app">
        <BarraLateral tema={tema} alternarTema={alternarTema} />
        <div className="conteudo">
          <TopoMovel tema={tema} alternarTema={alternarTema} />
          <main id="conteudo">
            <EsperaPelosDados>
              <Routes>
                <Route index element={<VisaoGeral />} />
                <Route path="aprendizagem" element={<Aprendizagem />} />
                <Route path="condicoes" element={<Condicoes />} />
                <Route path="onde-agir" element={<OndeAgir />} />
                <Route path="diagnostico" element={<Redirecionar para="/aprendizagem" />} />
                <Route path="demografia" element={<Redirecionar para="/condicoes" />} />
                <Route path="explorar" element={<Explorar />} />
                <Route path="municipio/:codigo" element={<Ficha />} />
                <Route path="sobre" element={<Sobre />} />
                <Route path="*" element={<NaoEncontrada />} />
              </Routes>
            </EsperaPelosDados>
          </main>
        </div>
      </div>
    </ProvedorDica>
  );
}
