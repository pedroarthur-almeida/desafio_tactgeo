/**
 * Evolução do IDEB oficial por edição: o recorte em destaque e o Brasil para comparar.
 * Ao passar o mouse, uma guia vertical mostra os valores da edição mais próxima.
 */

import { useState } from "react";

import { numero } from "../../util/formato";
import { useLargura } from "../../util/ganchos";
import { useDica } from "../Dica";
import { posicaoNoSvg } from "./pontos";

export interface Serie {
  rotulo: string;
  destaque: boolean;
  valores: { ano: number; ideb: number }[];
}

export function SerieIdeb({ series }: { series: Serie[] }) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const dica = useDica();
  const [anoSobre, setAnoSobre] = useState<number | null>(null);
  const anos = [...new Set(series.flatMap((s) => s.valores.map((v) => v.ano)))].sort((a, b) => a - b);
  if (anos.length < 2) return null;

  const W = largura;
  const H = Math.round(Math.min(300, Math.max(220, W * 0.36)));
  const [esq, dir, topo, base] = [30, W < 520 ? 70 : 96, 14, 30];
  const valores = series.flatMap((s) => s.valores.map((v) => v.ideb));
  const minimo = Math.max(0, Math.floor(Math.min(...valores)) - 0.5);
  const maximo = Math.min(10, Math.ceil(Math.max(...valores)) + 0.5);
  const x = (ano: number) => esq + ((ano - anos[0]!) / (anos.at(-1)! - anos[0]!)) * (W - esq - dir);
  const y = (v: number) => topo + (1 - (v - minimo) / (maximo - minimo)) * (H - topo - base);
  const passo = W < 520 ? 2 : 1;
  // Rótulos no fim das linhas, afastados quando os valores finais ficam muito próximos.
  const finais = series.map((s) => ({ s, ultimo: s.valores.at(-1)! })).sort((a, b) => b.ultimo.ideb - a.ultimo.ideb);
  let anterior = -Infinity;
  const rotulos = finais.map(({ s, ultimo }) => {
    const yy = Math.max(y(ultimo.ideb), anterior + 15);
    anterior = yy;
    return { s, ultimo, yy };
  });

  return (
    <div ref={ref}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`IDEB de ${anos[0]} a ${anos.at(-1)}: ${series.map((s) => s.rotulo).join(" e ")}`}
        onMouseMove={(e) => {
          const [px] = posicaoNoSvg(e, W);
          const ano = anos.reduce((a, b) => (Math.abs(x(b) - px) < Math.abs(x(a) - px) ? b : a));
          setAnoSobre(ano);
          dica.mostrar(
            <>
              <b>IDEB {ano}</b>
              {series.map((s) => {
                const v = s.valores.find((p) => p.ano === ano);
                return (
                  <div key={s.rotulo}>
                    {s.rotulo}: <b>{v ? numero(v.ideb, 1) : "sem dado"}</b>
                  </div>
                );
              })}
            </>,
            e,
          );
        }}
        onMouseLeave={() => {
          setAnoSobre(null);
          dica.esconder();
        }}
      >
        {Array.from({ length: Math.floor(maximo) - Math.ceil(minimo) + 1 }, (_, i) => Math.ceil(minimo) + i).map((v) => (
          <g key={v}>
            <line className="grade" x1={esq} x2={W - dir} y1={y(v)} y2={y(v)} />
            <text x={esq - 8} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {anos.map((ano, i) =>
          i % passo === 0 || i === anos.length - 1 ? (
            <text key={ano} x={x(ano)} y={H - 8} textAnchor="middle">
              {ano}
            </text>
          ) : null,
        )}
        {anoSobre !== null && <line x1={x(anoSobre)} x2={x(anoSobre)} y1={topo} y2={H - base} style={{ stroke: "var(--borda-forte)" }} />}
        {series.map((s) => (
          <g key={s.rotulo} className={s.destaque ? "serie-destaque" : "serie-referencia"}>
            <polyline points={s.valores.map((v) => `${x(v.ano)},${y(v.ideb)}`).join(" ")} />
            {s.valores.map((v) => (
              <circle key={v.ano} cx={x(v.ano)} cy={y(v.ideb)} r={s.destaque ? 3.5 : 2.5} />
            ))}
          </g>
        ))}
        {rotulos.map(({ s, ultimo, yy }) => (
          <text key={s.rotulo} x={x(ultimo.ano) + 10} y={yy + 4} className={s.destaque ? "rotulo-destaque" : undefined}>
            {s.rotulo} <tspan style={{ fontWeight: 700 }}>{numero(ultimo.ideb, 1)}</tspan>
          </text>
        ))}
      </svg>
    </div>
  );
}
