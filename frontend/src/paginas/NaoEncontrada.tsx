import { Link, useLocation } from "react-router";

/** Endereço que não corresponde a nenhuma aba. */
export function NaoEncontrada() {
  const { search } = useLocation();
  return (
    <div className="aviso">
      <h2>Página não encontrada</h2>
      <p>O endereço não corresponde a nenhuma análise do painel.</p>
      <Link to={{ pathname: "/", search }} style={{ color: "var(--alvor-texto)", fontWeight: 600 }}>
        Voltar à Visão geral
      </Link>
    </div>
  );
}
