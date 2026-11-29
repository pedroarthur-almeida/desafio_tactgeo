/** Bloco de uma análise: conclusão, número de destaque, contexto, ação e o gráfico que a prova. */

import type { ReactNode } from "react";

import { useNaTela } from "../util/ganchos";

export interface GraficoDoInsight {
  titulo: string;
  sub: string;
  corpo: ReactNode;
}

export interface InsightProps {
  ordem: number;
  id: string;
  tag: string;
  titulo: string;
  /** Número que resume a análise; opcional quando o título já diz tudo. */
  destaque?: ReactNode;
  legendaDestaque?: string;
  texto: ReactNode;
  /** O que a análise sugere para quem planeja; só quando acrescenta algo ao texto. */
  acao?: string;
  /** Recebe se o gráfico já entrou na tela, para animações que só começam nesse momento. */
  grafico: (visivel: boolean) => GraficoDoInsight;
}

export function Insight({ ordem, id, tag, titulo, destaque, legendaDestaque, texto, acao, grafico }: Readonly<InsightProps>) {
  const [ref, visivel] = useNaTela<HTMLDivElement>();
  const g = grafico(visivel);
  return (
    <article className="insight" id={id}>
      <div>
        <div className="tag">
          <span className="nr">{String(ordem).padStart(2, "0")}</span>
          {tag}
        </div>
        <h3>{titulo}</h3>
        {destaque !== undefined && (
          <div className="destaque">
            <span className="n num">{destaque}</span>
            <span className="l">{legendaDestaque}</span>
          </div>
        )}
        <p>{texto}</p>
        {acao && (
          <div className="acao">
            <span>Para quem decide</span>
            {acao}
          </div>
        )}
      </div>
      <div ref={ref} className={`grafico ${visivel ? "" : "escondido"}`}>
        <div className="grafico-titulo">{g.titulo}</div>
        <div className="grafico-sub">{g.sub}</div>
        {g.corpo}
      </div>
    </article>
  );
}
