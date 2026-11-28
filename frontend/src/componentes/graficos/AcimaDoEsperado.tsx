/** IDEB esperado para a renda (anel) e IDEB observado (ponto) dos municípios que mais superam o esperado. */

import type { LinhaMunicipio } from "../../api/tipos";
import { comSinal, numero } from "../../util/formato";
import { useLargura } from "../../util/ganchos";
import { useDica } from "../Dica";

export interface AcimaDoEsperadoProps {
  linhas: LinhaMunicipio[];
  aoSelecionar: (codigo: number) => void;
}

export function AcimaDoEsperado({ linhas, aoSelecionar }: Readonly<AcimaDoEsperadoProps>) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const dica = useDica();
  if (!linhas.length) return null;

  const W = largura;
  const nomeL = Math.min(170, W * 0.32);
  const [dir, topo, linhaH] = [70, 30, 26];
  const H = topo + linhas.length * linhaH + 12;
  const valores = linhas.flatMap((l) => [l.ideb, l.ideb_esperado_na_uf ?? l.ideb]);
  const xmin = Math.floor(Math.min(...valores)) - 0.5;
  const xmax = Math.min(10, Math.ceil(Math.max(...valores)) + 0.5);
  const x = (v: number) => nomeL + ((v - xmin) / (xmax - xmin)) * (W - nomeL - dir);
  const y = (i: number) => topo + i * linhaH + linhaH / 2;

  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Municípios que mais superam o IDEB esperado">
        <g>
          <circle cx={nomeL + 6} cy={10} r={5} style={{ fill: "none", stroke: "var(--texto-3)", strokeWidth: 2 }} />
          <text x={nomeL + 16} y={14}>
            esperado para a renda
          </text>
          <circle cx={nomeL + 170} cy={10} r={5} style={{ fill: "var(--serie)" }} />
          <text x={nomeL + 180} y={14}>
            observado
          </text>
        </g>
        {linhas.map((l, i) => {
          const esperado = l.ideb_esperado_na_uf ?? l.ideb;
          return (
            <g
              key={l.municipio}
              className="ponto"
              style={{ cursor: "pointer", transitionDelay: `${i * 40}ms` }}
              onClick={() => aoSelecionar(l.municipio)}
              onMouseMove={(e) =>
                dica.mostrar(
                  <>
                    <b>{l.municipio_nome}</b>
                    <br />
                    IDEB {numero(l.ideb, 1)} · esperado {numero(esperado, 1)}
                    <br />
                    <span className="c">PIB per capita R$ {numero((l.pib_per_capita ?? 0) / 1000, 1)} mil</span>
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
              <line className="grade" x1={nomeL} x2={W - dir} y1={y(i)} y2={y(i)} />
              <line x1={x(esperado)} x2={x(l.ideb)} y1={y(i)} y2={y(i)} style={{ stroke: "var(--serie)", strokeWidth: 3, strokeOpacity: 0.35 }} />
              <circle cx={x(esperado)} cy={y(i)} r={5} style={{ fill: "var(--papel)", stroke: "var(--texto-3)", strokeWidth: 2 }} />
              <circle cx={x(l.ideb)} cy={y(i)} r={6} style={{ fill: "var(--serie)", stroke: "var(--papel)", strokeWidth: 1.5 }} />
              <text x={W - dir + 10} y={y(i) + 4} style={{ fill: "var(--serie)", fontWeight: 700, fontSize: 12 }}>
                {comSinal(l.diferenca_do_esperado_na_uf)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
