/**
 * Uma linha por município: a nota no SAEB comparada ao limite das 25% piores do país e à
 * mediana do recorte. Mostra o quanto cada um está abaixo, e não só que está.
 */

import { useState } from "react";

import type { LinhaMunicipio } from "../../api/tipos";
import { numero } from "../../util/formato";
import { useLargura } from "../../util/ganchos";
import { useDica } from "../Dica";

export interface NotasAbaixoProps {
  linhas: LinhaMunicipio[];
  limiteNota: number | null;
  medianaNota: number | null;
  aoSelecionar: (codigo: number) => void;
}

const VISIVEIS = 14;

export function NotasAbaixo({ linhas, limiteNota, medianaNota, aoSelecionar }: Readonly<NotasAbaixoProps>) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const dica = useDica();
  const [todos, setTodos] = useState(false);
  if (!linhas.length) return null;

  const mostradas = todos ? linhas : linhas.slice(0, VISIVEIS);
  const W = largura;
  const nomeL = Math.min(170, W * 0.32);
  const [dir, topo, linhaH] = [56, 34, 22];
  const H = topo + mostradas.length * linhaH + 24;
  const referencias = [limiteNota, medianaNota].filter((v): v is number => v != null);
  const notas = linhas.map((l) => l.nota_media ?? 0);
  const xmin = Math.floor(Math.min(...notas) * 2) / 2 - 0.25;
  const xmax = Math.ceil(Math.max(...notas, ...referencias) * 2) / 2 + 0.25;
  const x = (v: number) => nomeL + ((v - xmin) / (xmax - xmin)) * (W - nomeL - dir);
  const y = (i: number) => topo + i * linhaH + linhaH / 2;

  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Nota no SAEB dos municípios que aprovam sem aprender">
        {limiteNota != null && (
          <g>
            <line x1={x(limiteNota)} x2={x(limiteNota)} y1={topo - 8} y2={H - 20} style={{ stroke: "var(--alvor-texto)", strokeDasharray: "4 4" }} />
            <text x={x(limiteNota)} y={topo - 16} textAnchor="middle" style={{ fill: "var(--alvor-texto)", fontWeight: 600 }}>
              25% piores do país ({numero(limiteNota, 1)})
            </text>
          </g>
        )}
        {medianaNota != null && (
          <g>
            <line x1={x(medianaNota)} x2={x(medianaNota)} y1={topo - 8} y2={H - 20} style={{ stroke: "var(--texto-3)", strokeDasharray: "2 3" }} />
            <text x={x(medianaNota)} y={H - 6} textAnchor="middle">
              mediana do recorte ({numero(medianaNota, 1)})
            </text>
          </g>
        )}
        {mostradas.map((l, i) => (
          <g
            key={l.municipio}
            className="ponto"
            style={{ cursor: "pointer", transitionDelay: `${i * 30}ms` }}
            onClick={() => aoSelecionar(l.municipio)}
            onMouseMove={(e) =>
              dica.mostrar(
                <>
                  <b>{l.municipio_nome}</b>
                  <br />
                  Nota <b>{numero(l.nota_media, 2)}</b> · aprovação {numero((l.rendimento ?? 0) * 100, 1)}%
                  <br />
                  <span className="c">IDEB {numero(l.ideb, 1)}</span>
                </>,
                e,
              )
            }
            onMouseLeave={dica.esconder}
          >
            <rect x={0} y={y(i) - linhaH / 2} width={W} height={linhaH} fill="transparent" />
            <text x={nomeL - 12} y={y(i) + 4} textAnchor="end" style={{ fill: "var(--texto)", fontSize: 12 }}>
              {l.municipio_nome}
            </text>
            <line x1={nomeL} x2={W - dir} y1={y(i)} y2={y(i)} className="grade" />
            {limiteNota != null && (
              <line x1={x(l.nota_media!)} x2={x(limiteNota)} y1={y(i)} y2={y(i)} style={{ stroke: "var(--alvor)", strokeWidth: 2, strokeOpacity: 0.45 }} />
            )}
            <circle cx={x(l.nota_media!)} cy={y(i)} r={5} style={{ fill: "var(--alvor)", stroke: "var(--papel)", strokeWidth: 1.5 }} />
            <text x={W - dir + 8} y={y(i) + 4} style={{ fontSize: 11.5 }}>
              {numero((l.rendimento ?? 0) * 100)}%
            </text>
          </g>
        ))}
        <text x={W - dir + 8} y={topo - 16} style={{ fontSize: 11 }}>
          aprov.
        </text>
      </svg>
      {linhas.length > VISIVEIS && (
        <button className="link-botao" onClick={() => setTodos(!todos)}>
          {todos ? "Mostrar menos" : `Ver todos os ${linhas.length}`}
        </button>
      )}
    </div>
  );
}
