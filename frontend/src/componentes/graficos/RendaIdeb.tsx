/** Dispersão PIB per capita (escala logarítmica) × IDEB, com a reta de tendência e casos rotulados. */

import type { relacaoRendaIdeb } from "./calculos";
import { useLargura } from "../../util/ganchos";
import { numero } from "../../util/formato";
import { useDica } from "../Dica";

export function RendaIdeb({
  dados,
  aoSelecionar,
}: {
  dados: ReturnType<typeof relacaoRendaIdeb>;
  aoSelecionar: (codigo: number) => void;
}) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const dica = useDica();
  const { validas, modelo, destaques } = dados;
  if (validas.length < 3) return null;

  const W = largura;
  const H = Math.round(Math.min(340, Math.max(240, W * 0.44)));
  const esq = 34;
  const dir = 20;
  const topo = 14;
  const base = 32;
  const pibs = validas.map((l) => l.pib_per_capita!);
  const xmin = Math.log(Math.min(...pibs) * 0.85);
  const xmax = Math.log(Math.max(...pibs) * 1.15);
  const ideb = validas.map((l) => l.ideb);
  const ymin = Math.floor(Math.min(...ideb)) - 0.5;
  const ymax = Math.min(10, Math.ceil(Math.max(...ideb)) + 0.5);
  const x = (v: number) => esq + ((Math.log(v) - xmin) / (xmax - xmin)) * (W - esq - dir);
  const y = (v: number) => topo + (1 - (v - ymin) / (ymax - ymin)) * (H - topo - base);
  const marcas = [2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000].filter((v) => Math.log(v) >= xmin && Math.log(v) <= xmax);
  const estreito = W < 520;
  const tendencia = (v: number) => (modelo ? modelo.intercepto + modelo.inclinacao * Math.log(v) : 0);
  const [xa, xb] = [Math.exp(xmin), Math.exp(xmax)];

  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Relação entre PIB per capita e IDEB">
        {Array.from({ length: Math.floor(ymax) - Math.ceil(ymin) + 1 }, (_, i) => Math.ceil(ymin) + i).map((v) => (
          <g key={v}>
            <line className="grade" x1={esq} x2={W - dir} y1={y(v)} y2={y(v)} />
            <text x={esq - 8} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {marcas
          .filter((_, i) => !estreito || i % 2 === 0)
          .map((v) => (
            <text key={v} x={x(v)} y={H - 8} textAnchor="middle">
              R$ {numero(v / 1000)} mil
            </text>
          ))}
        {modelo && (
          <>
            <line x1={x(xa)} x2={x(xb)} y1={y(tendencia(xa))} y2={y(tendencia(xb))} style={{ stroke: "var(--texto-2)", strokeWidth: 1.5, strokeDasharray: "6 5" }} />
            <text x={x(xa) + 4} y={y(tendencia(xa)) - 10}>
              tendência (r = {numero(modelo.r, 2)})
            </text>
          </>
        )}
        {validas.map((l, k) => {
          const destaque = destaques.has(l.municipio);
          return (
            <circle
              key={l.municipio}
              className="ponto"
              cx={x(l.pib_per_capita!)}
              cy={y(l.ideb)}
              r={destaque ? 5.5 : validas.length > 1000 ? 2 : 3.4}
              style={{
                fill: destaque ? "var(--alvor)" : "var(--serie)",
                fillOpacity: destaque ? 1 : 0.55,
                stroke: "var(--papel)",
                strokeWidth: destaque ? 2 : 0.8,
                transitionDelay: `${(k % 60) * 12}ms`,
              }}
              onClick={() => aoSelecionar(l.municipio)}
              onMouseMove={(e) =>
                dica.mostrar(
                  <>
                    <b>{l.municipio_nome}</b>
                    <br />
                    IDEB <b>{numero(l.ideb, 1)}</b> · PIB per capita R$ {numero(l.pib_per_capita! / 1000, 1)} mil
                  </>,
                  e,
                )
              }
              onMouseLeave={dica.esconder}
            />
          );
        })}
        {validas
          .filter((l) => destaques.has(l.municipio))
          .map((l) => {
            const paraEsquerda = x(l.pib_per_capita!) > W * 0.7;
            return (
              <text
                key={l.municipio}
                x={x(l.pib_per_capita!) + (paraEsquerda ? -10 : 10)}
                y={y(l.ideb) + 4}
                textAnchor={paraEsquerda ? "end" : "start"}
                style={{ fill: "var(--texto)", fontWeight: 600, fontSize: 12 }}
              >
                {l.municipio_nome} <tspan style={{ fill: "var(--texto-2)", fontWeight: 400 }}>{numero(l.ideb, 1)}</tspan>
              </text>
            );
          })}
      </svg>
    </div>
  );
}
