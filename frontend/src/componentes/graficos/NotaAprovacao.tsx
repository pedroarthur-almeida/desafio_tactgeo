/**
 * Nota no SAEB × aprovação, um ponto por município. A área destacada marca o alerta
 * "aprova sem aprender" (aprovação quase total e nota no quartil inferior do país), e os
 * municípios dentro dela aparecem na cor de destaque.
 */

import { useMemo, useState } from "react";

import type { LinhaMunicipio } from "../../api/tipos";
import { numero } from "../../util/formato";
import { useLargura } from "../../util/ganchos";
import { useDica } from "../Dica";
import { circulos, maisProximo, posicaoNoSvg } from "./pontos";

export interface NotaAprovacaoProps {
  linhas: LinhaMunicipio[];
  limiteNota: number | null;
  limiteAprovacao: number;
  aoSelecionar: (codigo: number) => void;
}

type Ponto = { linha: LinhaMunicipio; cx: number; cy: number };

export function NotaAprovacao({ linhas, limiteNota, limiteAprovacao, aoSelecionar }: Readonly<NotaAprovacaoProps>) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const dica = useDica();
  const [perto, setPerto] = useState<Ponto | null>(null);

  const g = useMemo(() => {
    const validas = linhas.filter((l) => l.nota_media !== null && l.rendimento !== null);
    if (validas.length < 3) return null;
    const W = largura;
    const H = Math.round(Math.min(340, Math.max(240, W * 0.44)));
    const [esq, dir, topo, base] = [44, 20, 30, 34];
    let [nmin, nmax, amin] = [limiteNota ?? Infinity, -Infinity, Infinity];
    for (const l of validas) {
      nmin = Math.min(nmin, l.nota_media!);
      nmax = Math.max(nmax, l.nota_media!);
      amin = Math.min(amin, l.rendimento! * 100);
    }
    const xmin = Math.floor(nmin * 2) / 2;
    const xmax = Math.ceil(nmax * 2) / 2;
    const ymin = Math.floor(amin / 5) * 5;
    const x = (v: number) => esq + ((v - xmin) / (xmax - xmin)) * (W - esq - dir);
    const y = (v: number) => topo + (1 - (v - ymin) / (100 - ymin)) * (H - topo - base);
    const pontos: Ponto[] = validas.map((l) => ({ linha: l, cx: x(l.nota_media!), cy: y(l.rendimento! * 100) }));
    const raio = validas.length > 1000 ? 1.8 : 3;
    return {
      W,
      H,
      esq,
      dir,
      topo,
      base,
      xmin,
      xmax,
      ymin,
      x,
      y,
      pontos,
      comuns: circulos(
        pontos.filter((p) => !p.linha.aprova_sem_aprender),
        raio,
      ),
      alertas: circulos(
        pontos.filter((p) => p.linha.aprova_sem_aprender),
        raio + 1,
      ),
    };
  }, [linhas, limiteNota, largura]);

  if (!g) return null;
  const { W, H, esq, dir, topo, base, xmin, xmax, ymin, x, y, pontos } = g;
  const passoY = 100 - ymin > 20 ? 10 : 5;
  const marcasX = Array.from({ length: Math.round((xmax - xmin) * 2) + 1 }, (_, i) => xmin + i * 0.5).filter((_, i, a) => a.length < 10 || i % 2 === 0);

  return (
    <div ref={ref}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Nota no SAEB e aprovação dos municípios"
        style={{ cursor: perto ? "pointer" : undefined }}
        onMouseMove={(e) => {
          const p = maisProximo(pontos, ...posicaoNoSvg(e, W));
          setPerto(p);
          if (!p) return dica.esconder();
          dica.mostrar(
            <>
              <b>{p.linha.municipio_nome}</b>
              <br />
              Nota <b>{numero(p.linha.nota_media, 2)}</b> · aprovação <b>{numero(p.linha.rendimento! * 100, 1)}%</b>
              <br />
              <span className="c">IDEB {numero(p.linha.ideb, 1)}</span>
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
            <rect x={esq} y={y(100)} width={Math.max(0, x(limiteNota) - esq)} height={y(limiteAprovacao * 100) - y(100)} style={{ fill: "var(--faixa)" }} />
            <line x1={x(limiteNota)} x2={x(limiteNota)} y1={topo} y2={H - base} style={{ stroke: "var(--alvor-texto)", strokeDasharray: "4 4" }} />
            <line
              x1={esq}
              x2={W - dir}
              y1={y(limiteAprovacao * 100)}
              y2={y(limiteAprovacao * 100)}
              style={{ stroke: "var(--alvor-texto)", strokeDasharray: "4 4" }}
            />
            <text x={esq} y={topo - 12} style={{ fill: "var(--alvor-texto)", fontWeight: 600 }}>
              ▮ aprova sem aprender: aprovação de {numero(limiteAprovacao * 100)}% ou mais e nota abaixo de {numero(limiteNota, 1)}
            </text>
          </>
        )}
        <path className="pontos" d={g.comuns} style={{ fill: "var(--serie)", fillOpacity: 0.5 }} />
        <path className="pontos" d={g.alertas} style={{ fill: "var(--alvor)", stroke: "var(--papel)", strokeWidth: 1 }} />
        {perto && <circle cx={perto.cx} cy={perto.cy} r={5} className="ponto-sobre" />}
        <text x={W - dir} y={topo + (H - topo - base) - 6} textAnchor="end" style={{ fill: "var(--texto-2)" }}>
          nota média no SAEB →
        </text>
      </svg>
    </div>
  );
}
