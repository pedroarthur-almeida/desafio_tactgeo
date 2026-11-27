import { Link, useLocation } from "react-router";

export function EmConstrucao({ titulo }: { titulo: string }) {
  const { search } = useLocation();
  return (
    <div className="aviso">
      <h2>{titulo}</h2>
      <p>Esta análise está em construção.</p>
      <Link to={{ pathname: "/", search }} style={{ color: "var(--alvor-texto)", fontWeight: 600 }}>
        Voltar ao Panorama
      </Link>
    </div>
  );
}
