/** Dispersão PIB per capita (escala logarítmica) × IDEB, com a reta de tendência e casos rotulados. */

import { useMemo, useState } from "react";

import type { LinhaMunicipio } from "../../api/tipos";
import { numero } from "../../util/formato";
import { useLargura } from "../../util/ganchos";
import { useDica } from "../Dica";
import type { relacaoRendaIdeb } from "./calculos";
import { circulos, maisProximo, posicaoNoSvg } from "./pontos";

type Ponto = { linha: LinhaMunicipio; cx: number; cy: number; destaque: boolean };

export function RendaIdeb({ dados, aoSelecionar }: { dados: ReturnType<typeof relacaoRendaIdeb>; aoSelecionar: (codigo: number) => void }) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const dica = useDica();
  const [perto, setPerto] = useState<Ponto | null>(null);
  const { validas, modelo, destaques } = dados;

  const g = useMemo(() => {
    if (validas.length < 3) return null;
    const W = largura;
    const H = Math.round(Math.min(340, Math.max(240, W * 0.44)));
    const [esq, dir, topo, base] = [34, 20, 14, 32];
    let [pmin, pmax, imin, imax] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const l of validas) {
      pmin = Math.min(pmin, l.pib_per_capita!);
      pmax = Math.max(pmax, l.pib_per_capita!);
      imin = Math.min(imin, l.ideb);
      imax = Math.max(imax, l.ideb);
    }
    const xmin = Math.log(pmin * 0.85);
    const xmax = Math.log(pmax * 1.15);
    const ymin = Math.floor(imin) - 0.5;
    const ymax = Math.min(10, Math.ceil(imax) + 0.5);
    const x = (v: number) => esq + ((Math.log(v) - xmin) / (xmax - xmin)) * (W - esq - dir);
    const y = (v: number) => topo + (1 - (v - ymin) / (ymax - ymin)) * (H - topo - base);
    const pontos: Ponto[] = validas.map((l) => ({ linha: l, cx: x(l.pib_per_capita!), cy: y(l.ideb), destaque: destaques.has(l.municipio) }));
    const raio = validas.length > 1000 ? 1.8 : 3.2;
    return {
      W,
      H,
      esq,
      dir,
      xmin,
      xmax,
      ymin,
      ymax,
      x,
      y,
      pontos,
      raio,
      comuns: circulos(
        pontos.filter((p) => !p.destaque),
        raio,
      ),
      marcados: circulos(
        pontos.filter((p) => p.destaque),
        5,
      ),
    };
  }, [validas, destaques, largura]);

  if (!g) return null;
  const { W, H, esq, dir, xmin, xmax, ymin, ymax, x, y, pontos } = g;
  const marcas = [2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000].filter((v) => Math.log(v) >= xmin && Math.log(v) <= xmax);
  const estreito = W < 520;
  const tendencia = (v: number) => (modelo ? modelo.intercepto + modelo.inclinacao * Math.log(v) : 0);
  const [xa, xb] = [Math.exp(xmin), Math.exp(xmax)];

  return (
    <div ref={ref}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Relação entre PIB per capita e IDEB"
        style={{ cursor: perto ? "pointer" : undefined }}
        onMouseMove={(e) => {
          const p = maisProximo(pontos, ...posicaoNoSvg(e, W));
          setPerto(p);
          if (!p) return dica.esconder();
          dica.mostrar(
            <>
              <b>{p.linha.municipio_nome}</b>
              <br />
              IDEB <b>{numero(p.linha.ideb, 1)}</b> · PIB per capita R$ {numero(p.linha.pib_per_capita! / 1000, 1)} mil
            </>,
            e,
          );
        }}
        onMouseLeave={() => {
          setPerto(null);
          dica.esconder();
        }}
        onClick={(e) => {
          const p = maisProximo(pontos, ...posicaoNoSvg(e, W));
          if (p) aoSelecionar(p.linha.municipio);
        }}
      >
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
        <path className="pontos" d={g.comuns} style={{ fill: "var(--serie)", fillOpacity: 0.5 }} />
        {modelo && (
          <>
            <line
              x1={x(xa)}
              x2={x(xb)}
              y1={y(tendencia(xa))}
              y2={y(tendencia(xb))}
              style={{ stroke: "var(--texto-2)", strokeWidth: 1.5, strokeDasharray: "6 5" }}
            />
            <text x={x(xa) + 4} y={y(tendencia(xa)) - 10}>
              tendência (r = {numero(modelo.r, 2)})
            </text>
          </>
        )}
        <path className="pontos" d={g.marcados} style={{ fill: "var(--alvor)", stroke: "var(--papel)", strokeWidth: 2 }} />
        {pontos
          .filter((p) => p.destaque)
          .map((p) => {
            const paraEsquerda = p.cx > W * 0.7;
            return (
              <text
                key={p.linha.municipio}
                x={p.cx + (paraEsquerda ? -10 : 10)}
                y={p.cy + 4}
                textAnchor={paraEsquerda ? "end" : "start"}
                style={{ fill: "var(--texto)", fontWeight: 600, fontSize: 12 }}
              >
                {p.linha.municipio_nome} <tspan style={{ fill: "var(--texto-2)", fontWeight: 400 }}>{numero(p.linha.ideb, 1)}</tspan>
              </text>
            );
          })}
        {perto && <circle cx={perto.cx} cy={perto.cy} r={5} className="ponto-sobre" />}
      </svg>
    </div>
  );
}
