/**
 * Paginação das tabelas de municípios: quantos estão na tela, de quantos, e as páginas com
 * a primeira, a última e as vizinhas da atual ("1 … 4 5 6 … 157"). Quando há páginas escondidas
 * nas reticências, um campo leva direto a qualquer uma.
 */

import { useState, type FormEvent } from "react";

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

/** "Ir para a página": aceita o número digitado e o encaixa entre 1 e a última. */
function IrParaPagina({ ultima, aoMudar }: Readonly<{ ultima: number; aoMudar: (pagina: number) => void }>) {
  const [texto, setTexto] = useState("");
  const ir = (e: FormEvent) => {
    e.preventDefault();
    const n = Number.parseInt(texto, 10);
    if (Number.isFinite(n)) aoMudar(Math.min(ultima, Math.max(1, n)));
    setTexto("");
  };
  return (
    <form className="paginacao-ir" onSubmit={ir} noValidate>
      <label>
        Ir para a página
        <input type="number" inputMode="numeric" min={1} max={ultima} value={texto} onChange={(e) => setTexto(e.target.value)} />
      </label>
      <button type="submit" disabled={texto === ""}>
        Ir
      </button>
    </form>
  );
}

export function Paginacao({ pagina, total, porPagina, aoMudar, rotulo = "municípios" }: Readonly<PaginacaoProps>) {
  const ultima = Math.max(1, Math.ceil(total / porPagina));
  if (total <= porPagina) return null;
  const inicio = (pagina - 1) * porPagina + 1;
  const fim = Math.min(total, pagina * porPagina);
  const visiveis = paginasVisiveis(pagina, ultima);

  return (
    <nav className="paginacao" aria-label="Páginas da tabela">
      <span className="paginacao-conta">
        {numero(inicio)} a {numero(fim)} de {numero(total)} {rotulo}
      </span>
      {visiveis.includes(null) && <IrParaPagina ultima={ultima} aoMudar={aoMudar} />}
      <div className="paginacao-paginas">
        <button onClick={() => aoMudar(pagina - 1)} disabled={pagina === 1} aria-label="Página anterior">
          ‹
        </button>
        {visiveis.map((p, i) =>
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
