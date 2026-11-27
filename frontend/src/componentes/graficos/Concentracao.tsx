/**
 * Curva de concentração: municípios ordenados do que tem mais alunos sem internet na
 * escola para o que tem menos, com o total acumulado. Marca quantos somam metade.
 */

import type { concentracao } from "./calculos";
import { useLargura } from "../../util/ganchos";
import { numero } from "../../util/formato";
import { useDica } from "../Dica";

export function Concentracao({
  dados,
  desenhar,
  aoSelecionar,
}: {
  dados: ReturnType<typeof concentracao>;
  desenhar: boolean;
  aoSelecionar: (codigo: number) => void;
}) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const dica = useDica();
  const { ordenadas, curva, metade } = dados;
  if (ordenadas.length < 2) return null;

  const W = largura;
  const H = Math.round(Math.min(300, Math.max(220, W * 0.38)));
  const esq = 40;
  const dir = 16;
  const topo = 14;
  const base = 30;
  const x = (i: number) => esq + (i / (ordenadas.length - 1)) * (W - esq - dir);
  const y = (v: number) => topo + (1 - v) * (H - topo - base);
  const pontos = curva.map((c, i) => `${x(i).toFixed(1)},${y(c).toFixed(1)}`);
  const xm = x(metade - 1);
  const ym = y(curva[metade - 1]!);
  const comprimento = W * 1.6;

  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${metade} municípios reúnem metade dos alunos sem internet`}>
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <g key={v}>
            <line className="grade" x1={esq} x2={W - dir} y1={y(v)} y2={y(v)} />
            <text x={esq - 8} y={y(v) + 4} textAnchor="end">
              {numero(v * 100)}%
            </text>
          </g>
        ))}
        <polygon points={`${x(0)},${y(0)} ${pontos.join(" ")} ${x(ordenadas.length - 1)},${y(0)}`} style={{ fill: "var(--serie)", fillOpacity: 0.08 }} />
        <polyline
          points={pontos.join(" ")}
          style={{
            fill: "none",
            stroke: "var(--serie)",
            strokeWidth: 2.5,
            strokeLinejoin: "round",
            strokeDasharray: comprimento,
            strokeDashoffset: desenhar ? 0 : comprimento,
            transition: "stroke-dashoffset 1.4s ease",
          }}
        />
        <line x1={xm} x2={xm} y1={ym} y2={y(0)} style={{ stroke: "var(--alvor-texto)", strokeDasharray: "4 4" }} />
        <line x1={esq} x2={xm} y1={ym} y2={ym} style={{ stroke: "var(--alvor-texto)", strokeDasharray: "4 4" }} />
        <circle cx={xm} cy={ym} r={6} style={{ fill: "var(--alvor)", stroke: "var(--papel)", strokeWidth: 2.5 }} />
        <text x={xm + 12} y={ym + 22} style={{ fill: "var(--texto)", fontWeight: 700, fontSize: 13 }}>
          {metade} municípios
        </text>
        <text x={xm + 12} y={ym + 39} style={{ fill: "var(--texto-2)", fontSize: 12 }}>
          reúnem 50% dos alunos sem internet
        </text>
        {ordenadas.map((l, i) => (
          <rect
            key={l.municipio}
            x={x(i) - (W - esq - dir) / ordenadas.length / 2}
            y={topo}
            width={Math.max(2, (W - esq - dir) / ordenadas.length)}
            height={H - topo - base}
            fill="transparent"
            style={{ cursor: "pointer" }}
            onClick={() => aoSelecionar(l.municipio)}
            onMouseMove={(e) =>
              dica.mostrar(
                <>
                  <b>{l.municipio_nome}</b>
                  <br />
                  {numero(l.alunos_sem_internet)} alunos sem internet
                  <br />
                  <span className="c">
                    {i + 1}º · acumulado {numero(curva[i]! * 100)}%
                  </span>
                </>,
                e,
              )
            }
            onMouseLeave={dica.esconder}
          />
        ))}
        <text x={esq} y={H - 8}>
          1º
        </text>
        <text x={W - dir} y={H - 8} textAnchor="end">
          {ordenadas.length}º município
        </text>
      </svg>
    </div>
  );
}
