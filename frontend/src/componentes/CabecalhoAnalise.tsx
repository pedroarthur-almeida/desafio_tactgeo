/** Abertura noturna das abas de análise: a conclusão principal e os números que a sustentam. */

import type { ReactNode } from "react";

export interface NumeroDoCabecalho {
  valor: ReactNode;
  descricao: ReactNode;
}

export interface CabecalhoAnaliseProps {
  sobrelinha: string;
  titulo: string;
  lead: string;
  numeros: NumeroDoCabecalho[];
  /** Conteúdo da coluna da direita (um gráfico ou o mapa). */
  lateral?: ReactNode;
  /** Conteúdo abaixo do texto, no lugar dos números (atalhos, por exemplo). */
  rodape?: ReactNode;
}

export function CabecalhoAnalise({ sobrelinha, titulo, lead, numeros, lateral, rodape }: Readonly<CabecalhoAnaliseProps>) {
  return (
    <section className="abertura" aria-labelledby="titulo-analise">
      <div className="abertura-grade" style={lateral ? undefined : { gridTemplateColumns: "minmax(0, 1fr)" }}>
        <div>
          <div className="sobrelinha">{sobrelinha}</div>
          <h1 id="titulo-analise" style={lateral ? undefined : { maxWidth: "22ch" }}>
            {titulo}
          </h1>
          <p className="lead" style={lateral ? undefined : { maxWidth: "70ch" }}>
            {lead}
          </p>
          {numeros.length > 0 && (
            <div className={`numeros ${lateral ? "" : "em-linha"}`} style={lateral ? undefined : { flexDirection: "row", flexWrap: "wrap", gap: "0 40px" }}>
              {numeros.map((n, i) => (
                <div key={i} className="numero" style={lateral ? undefined : { flex: "1 1 260px" }}>
                  <div className="v num">{n.valor}</div>
                  <div className="d">{n.descricao}</div>
                </div>
              ))}
            </div>
          )}
          {rodape}
        </div>
        {lateral && <div className="mapa-area">{lateral}</div>}
      </div>
    </section>
  );
}
