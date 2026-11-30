/**
 * Paginação das tabelas de municípios: quantos estão na tela, de quantos, e as páginas com
 * a primeira, a última e as vizinhas da atual ("1 … 4 5 6 … 157").
 */

import { numero } from "../util/formato";
import { paginasVisiveis } from "../util/paginas";

export interface PaginacaoProps {
  /** Página atual, a partir de 1. */
  pagina: number;
  total: number;
  porPagina: number;
  aoMudar: (pagina: number) => void;
  /** O que está sendo contado, no plural: "municípios". */
  rotulo?: string;
}

export function Paginacao({ pagina, total, porPagina, aoMudar, rotulo = "municípios" }: Readonly<PaginacaoProps>) {
  const ultima = Math.max(1, Math.ceil(total / porPagina));
  if (total <= porPagina) return null;
  const inicio = (pagina - 1) * porPagina + 1;
  const fim = Math.min(total, pagina * porPagina);

  return (
    <nav className="paginacao" aria-label="Páginas da tabela">
      <span className="paginacao-conta">
        {numero(inicio)} a {numero(fim)} de {numero(total)} {rotulo}
      </span>
      <div className="paginacao-paginas">
        <button onClick={() => aoMudar(pagina - 1)} disabled={pagina === 1} aria-label="Página anterior">
          ‹
        </button>
        {paginasVisiveis(pagina, ultima).map((p, i) =>
          p === null ? (
            <span key={`r${i}`} className="reticencias" aria-hidden="true">
              …
            </span>
          ) : (
            <button key={p} onClick={() => aoMudar(p)} aria-current={p === pagina ? "page" : undefined} aria-label={`Página ${p}`}>
              {p}
            </button>
          ),
        )}
        <button onClick={() => aoMudar(pagina + 1)} disabled={pagina === ultima} aria-label="Próxima página">
          ›
        </button>
      </div>
    </nav>
  );
}
