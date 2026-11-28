/**
 * Quadrantes: percentual de alunos sem internet na escola (horizontal) × IDEB em relação ao
 * esperado para a renda (vertical). O quadrante de baixo à direita soma as duas necessidades.
 */

import type { LinhaMunicipio } from "../../api/tipos";
import { ABAIXO_DO_ESPERADO, percentualSemInternet, SEM_INTERNET_RELEVANTE } from "../../hooks/useOndeAgir";
import { comSinal, numero } from "../../util/formato";
import { useLargura } from "../../util/ganchos";
import { useDica } from "../Dica";

export interface PrioridadeProps {
  linhas: LinhaMunicipio[];
  prioritarios: Set<number>;
  aoSelecionar: (codigo: number) => void;
}

export function Prioridade({ linhas, prioritarios, aoSelecionar }: Readonly<PrioridadeProps>) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const dica = useDica();
  if (linhas.length < 3) return null;

  const W = largura;
  const H = Math.round(Math.min(360, Math.max(260, W * 0.46)));
  const [esq, dir, topo, base] = [40, 20, 28, 36];
  const difs = linhas.map((l) => l.diferenca_do_esperado_na_uf!);
  const lim = Math.max(1, Math.ceil(Math.max(...difs.map(Math.abs)) * 2) / 2);
  const x = (v: number) => esq + v * (W - esq - dir);
  const y = (v: number) => topo + (1 - (v + lim) / (2 * lim)) * (H - topo - base);
  // Áreas pequenas desenhadas primeiro; prioritários por cima.
  const ordenadas = [...linhas].sort((a, b) => Number(prioritarios.has(a.municipio)) - Number(prioritarios.has(b.municipio)));
  const maxAlunos = Math.max(...linhas.map((l) => l.alunos ?? 0), 1);
  const raio = (l: LinhaMunicipio) => 2.5 + Math.sqrt((l.alunos ?? 0) / maxAlunos) * 11;

  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Municípios por falta de internet e resultado em relação ao esperado">
        <rect
          x={x(SEM_INTERNET_RELEVANTE)}
          y={y(ABAIXO_DO_ESPERADO)}
          width={x(1) - x(SEM_INTERNET_RELEVANTE)}
          height={y(-lim) - y(ABAIXO_DO_ESPERADO)}
          style={{ fill: "var(--faixa)" }}
        />
        <text x={x(1) - 6} y={H - base - 8} textAnchor="end" style={{ fill: "var(--alvor-texto)", fontWeight: 600 }}>
          prioridade: abaixo do esperado e sem internet
        </text>
        {Array.from({ length: 2 * Math.floor(lim) + 1 }, (_, i) => i - Math.floor(lim)).map((v) => (
          <g key={v}>
            <line className="grade" x1={esq} x2={W - dir} y1={y(v)} y2={y(v)} />
            <text x={esq - 8} y={y(v) + 4} textAnchor="end">
              {v === 0 ? "0" : comSinal(v, 0)}
            </text>
          </g>
        ))}
        <line x1={esq} x2={W - dir} y1={y(0)} y2={y(0)} style={{ stroke: "var(--texto-3)" }} />
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <text key={v} x={x(v)} y={H - 16} textAnchor="middle">
            {numero(v * 100)}%
          </text>
        ))}
        <text x={x(1)} y={H - 2} textAnchor="end" style={{ fill: "var(--texto-2)" }}>
          alunos sem internet na escola →
        </text>
        <text x={esq} y={topo - 12} style={{ fill: "var(--texto-2)" }}>
          ↑ IDEB acima do esperado para a renda
        </text>
        {ordenadas.map((l, k) => {
          const prioritario = prioritarios.has(l.municipio);
          return (
            <circle
              key={l.municipio}
              className="ponto"
              cx={x(percentualSemInternet(l)!)}
              cy={y(Math.max(-lim, Math.min(lim, l.diferenca_do_esperado_na_uf!)))}
              r={raio(l)}
              style={{
                fill: prioritario ? "var(--alvor)" : "var(--serie)",
                fillOpacity: prioritario ? 0.85 : 0.35,
                stroke: "var(--papel)",
                strokeWidth: 1,
                transitionDelay: `${(k % 60) * 10}ms`,
              }}
              onClick={() => aoSelecionar(l.municipio)}
              onMouseMove={(e) =>
                dica.mostrar(
                  <>
                    <b>{l.municipio_nome}</b>
                    <br />
                    IDEB {numero(l.ideb, 1)}, esperado {numero(l.ideb_esperado_na_uf, 1)} ({comSinal(l.diferenca_do_esperado_na_uf)})
                    <br />
                    {numero(percentualSemInternet(l)! * 100)}% dos alunos sem internet <span className="c">({numero(l.alunos_sem_internet)})</span>
                  </>,
                  e,
                )
              }
              onMouseLeave={dica.esconder}
            />
          );
        })}
      </svg>
    </div>
  );
}
