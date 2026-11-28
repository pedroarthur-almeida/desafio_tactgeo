/**
 * Nota no SAEB × aprovação, um ponto por município. As linhas marcam os limites do alerta
 * "aprova sem aprender" (aprovação quase total e nota no quartil inferior do país).
 */

import type { LinhaMunicipio } from "../../api/tipos";
import { numero } from "../../util/formato";
import { useLargura } from "../../util/ganchos";
import { useDica } from "../Dica";

export interface NotaAprovacaoProps {
  linhas: LinhaMunicipio[];
  limiteNota: number | null;
  limiteAprovacao: number;
  aoSelecionar: (codigo: number) => void;
}

export function NotaAprovacao({ linhas, limiteNota, limiteAprovacao, aoSelecionar }: Readonly<NotaAprovacaoProps>) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const dica = useDica();
  const validas = linhas.filter((l) => l.nota_media !== null && l.rendimento !== null);
  if (validas.length < 3) return null;

  const W = largura;
  const H = Math.round(Math.min(340, Math.max(240, W * 0.44)));
  const [esq, dir, topo, base] = [44, 20, 30, 34];
  const notas = validas.map((l) => l.nota_media!);
  const aprov = validas.map((l) => l.rendimento! * 100);
  const xmin = Math.floor(Math.min(...notas, limiteNota ?? 99) * 2) / 2;
  const rotuloX = "nota média no SAEB";
  const xmax = Math.ceil(Math.max(...notas) * 2) / 2;
  const ymin = Math.floor(Math.min(...aprov) / 5) * 5;
  const x = (v: number) => esq + ((v - xmin) / (xmax - xmin)) * (W - esq - dir);
  const y = (v: number) => topo + (1 - (v - ymin) / (100 - ymin)) * (H - topo - base);
  const passoY = 100 - ymin > 20 ? 10 : 5;
  const marcasX = Array.from({ length: Math.round((xmax - xmin) * 2) + 1 }, (_, i) => xmin + i * 0.5).filter((_, i, a) => a.length < 10 || i % 2 === 0);

  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Nota no SAEB e aprovação dos municípios">
        {Array.from({ length: Math.floor((100 - ymin) / passoY) + 1 }, (_, i) => ymin + i * passoY).map((v) => (
          <g key={v}>
            <line className="grade" x1={esq} x2={W - dir} y1={y(v)} y2={y(v)} />
            <text x={esq - 8} y={y(v) + 4} textAnchor="end">
              {v}%
            </text>
          </g>
        ))}
        {marcasX.map((v) => (
          <text key={v} x={x(v)} y={H - 10} textAnchor="middle">
            {numero(v, 1)}
          </text>
        ))}
        {limiteNota != null && (
          <>
            <rect
              x={esq}
              y={y(100)}
              width={Math.max(0, x(limiteNota) - esq)}
              height={y(limiteAprovacao * 100) - y(100)}
              style={{ fill: "var(--faixa)" }}
            />
            <line x1={x(limiteNota)} x2={x(limiteNota)} y1={topo} y2={H - base} style={{ stroke: "var(--alvor-texto)", strokeDasharray: "4 4" }} />
            <line x1={esq} x2={W - dir} y1={y(limiteAprovacao * 100)} y2={y(limiteAprovacao * 100)} style={{ stroke: "var(--alvor-texto)", strokeDasharray: "4 4" }} />
            <text x={esq} y={topo - 12} style={{ fill: "var(--alvor-texto)", fontWeight: 600 }}>
              ▮ aprova sem aprender: aprovação de {numero(limiteAprovacao * 100)}% ou mais e nota abaixo de {numero(limiteNota, 1)}
            </text>
          </>
        )}
        {validas.map((l, k) => {
          const alerta = Boolean(l.aprova_sem_aprender);
          return (
            <circle
              key={l.municipio}
              className="ponto"
              cx={x(l.nota_media!)}
              cy={y(l.rendimento! * 100)}
              r={alerta ? 4.5 : validas.length > 1000 ? 2 : 3.2}
              style={{
                fill: alerta ? "var(--alvor)" : "var(--serie)",
                fillOpacity: alerta ? 1 : 0.5,
                stroke: "var(--papel)",
                strokeWidth: alerta ? 1.5 : 0.6,
                transitionDelay: `${(k % 60) * 12}ms`,
              }}
              onClick={() => aoSelecionar(l.municipio)}
              onMouseMove={(e) =>
                dica.mostrar(
                  <>
                    <b>{l.municipio_nome}</b>
                    <br />
                    Nota <b>{numero(l.nota_media, 2)}</b> · aprovação <b>{numero(l.rendimento! * 100, 1)}%</b>
                    <br />
                    <span className="c">IDEB {numero(l.ideb, 1)}</span>
                  </>,
                  e,
                )
              }
              onMouseLeave={dica.esconder}
            />
          );
        })}
        <text x={W - dir} y={topo + (H - topo - base) - 6} textAnchor="end" style={{ fill: "var(--texto-2)" }}>
          {rotuloX} →
        </text>
      </svg>
    </div>
  );
}
