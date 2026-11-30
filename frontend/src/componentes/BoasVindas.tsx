/** Faixa de boas-vindas na primeira visita: o objetivo do painel e onde começar. Some ao fechar. */

import { useState } from "react";
import { Link, useLocation } from "react-router";

const CHAVE = "alvor:boas-vindas-vista";

export function BoasVindas() {
  const { search } = useLocation();
  const [visivel, setVisivel] = useState(() => localStorage.getItem(CHAVE) !== "1");
  if (!visivel) return null;
  const fechar = () => {
    localStorage.setItem(CHAVE, "1");
    setVisivel(false);
  };
  return (
    <aside className="boas-vindas" aria-label="Sobre o painel">
      <p>
        <b>O Alvor mostra como está a educação pública nos municípios e onde agir primeiro</b>, a partir do IDEB, do Censo Escolar e de dados do IBGE. Escolha o
        estado, a etapa, a rede e a edição nos filtros; cada aba responde a uma pergunta.
      </p>
      <Link to={{ pathname: "/sobre", search }}>Como ler o painel</Link>
      <button onClick={fechar} aria-label="Fechar">
        ×
      </button>
    </aside>
  );
}
