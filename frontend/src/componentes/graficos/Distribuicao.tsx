/**
 * IDEB de cada município em cada edição (pontos) com a faixa dos 10% piores aos 10%
 * melhores. Mostra a distribuição se abrindo ou se fechando ao longo do tempo.
 *
 * São cerca de 2 mil pontos numa UF. Em vez de um círculo por ponto (cada um com
 * animação e eventos próprios, o que travava a página ao rolar até o gráfico), cada
 * edição é um único caminho, e um só tratador de mouse acha o ponto mais próximo.
 */

import { useMemo, useState } from "react";

import type { Desigualdade } from "../../api/tipos";
import { useLargura } from "../../util/ganchos";
import { numero } from "../../util/formato";
import { useDica } from "../Dica";

/** Deslocamento horizontal estável por município e ano, para os pontos não se sobreporem. */
function espalhar(codigo: number, ano: number): number {
  const h = ((codigo * 2654435761 + ano * 40503) % 4294967296) / 4294967296;
  return h - 0.5;
}

interface Ponto {
  municipio: number;
  nome: string;
  ano: number;
  valor: number;
  coluna: number;
  cx: number;
  cy: number;
}

const RAIO = 2.3;

/** Escalas, pontos e um caminho por edição; calculado uma vez por dados e largura. */
function desenhar(dados: Desigualdade, largura: number) {
  const faixas = dados.recorte;
  if (faixas.length < 2) return null;
  const W = largura;
  const H = Math.round(Math.min(340, Math.max(240, W * 0.42)));
  const esq = 30;
  const dir = 16;
  const topo = 16;
  const base = 30;
  const folga = W < 520 ? 34 : 56;
  const x = (i: number) => esq + folga + (i * (W - esq - dir - 2 * folga)) / (faixas.length - 1);
  let menor = Infinity;
  let maior = -Infinity;
  for (const v of [...faixas.flatMap((f) => [f.p10, f.p90]), ...dados.municipios.flatMap((m) => Object.values(m.serie))]) {
    if (v < menor) menor = v;
    if (v > maior) maior = v;
  }
  const minimo = Math.max(0, Math.floor(menor) - 0.5);
  const maximo = Math.min(10, Math.ceil(maior) + 0.5);
  const y = (v: number) => topo + (1 - (v - minimo) / (maximo - minimo)) * (H - topo - base);
  const largEspalhar = Math.min(34, ((W - esq - dir - 2 * folga) / faixas.length) * 0.7);

  const pontos: Ponto[] = [];
  const caminhos = faixas.map((f, i) => {
    let d = "";
    for (const m of dados.municipios) {
      const v = m.serie[String(f.ano)];
      if (v === undefined) continue;
      const cx = x(i) + espalhar(m.municipio, f.ano) * largEspalhar;
      const cy = y(v);
      pontos.push({ municipio: m.municipio, nome: m.municipio_nome, ano: f.ano, valor: v, coluna: i, cx, cy });
      // Círculo como dois arcos: o caminho inteiro da edição é um elemento só.
      d += `M${(cx - RAIO).toFixed(1)} ${cy.toFixed(1)}a${RAIO} ${RAIO} 0 1 0 ${2 * RAIO} 0a${RAIO} ${RAIO} 0 1 0 ${-2 * RAIO} 0`;
    }
    return d;
  });
  return { W, H, esq, dir, x, y, minimo, maximo, largEspalhar, pontos, caminhos };
}

export function Distribuicao({ dados, aoSelecionar }: { dados: Desigualdade; aoSelecionar: (codigo: number) => void }) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const dica = useDica();
  const [perto, setPerto] = useState<Ponto | null>(null);
  const geometria = useMemo(() => desenhar(dados, largura), [dados, largura]);
  const faixas = dados.recorte;
  if (!geometria) return null;
  const { W, H, esq, dir, x, y, minimo, maximo, largEspalhar, pontos, caminhos } = geometria;
  const passo = W < 520 ? 2 : 1;
  const primeiro = faixas[0]!;
  const ultimo = faixas[faixas.length - 1]!;

  // Ponto mais próximo do cursor, na coluna da edição mais próxima (até 10 px).
  const maisProximo = (e: React.MouseEvent<SVGSVGElement>): Ponto | null => {
    const caixa = e.currentTarget.getBoundingClientRect();
    const escala = W / caixa.width;
    const px = (e.clientX - caixa.left) * escala;
    const py = (e.clientY - caixa.top) * escala;
    let coluna = 0;
    faixas.forEach((_, i) => {
      if (Math.abs(x(i) - px) < Math.abs(x(coluna) - px)) coluna = i;
    });
    let melhor: Ponto | null = null;
    let distancia = 10 * 10;
    for (const p of pontos) {
      if (p.coluna !== coluna) continue;
      const d = (p.cx - px) ** 2 + (p.cy - py) ** 2;
      if (d < distancia) {
        melhor = p;
        distancia = d;
      }
    }
    return melhor;
  };

  return (
    <div ref={ref}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`IDEB dos municípios de ${primeiro.ano} a ${ultimo.ano}`}
        style={{ cursor: perto ? "pointer" : undefined }}
        onMouseMove={(e) => {
          const p = maisProximo(e);
          setPerto(p);
          if (!p) return dica.esconder();
          dica.mostrar(
            <>
              <b>{p.nome}</b>
              <br />
              IDEB {p.ano}: <b>{numero(p.valor, 1)}</b>
            </>,
            e,
          );
        }}
        onMouseLeave={() => {
          setPerto(null);
          dica.esconder();
        }}
        onClick={(e) => {
          const p = maisProximo(e);
          if (p) aoSelecionar(p.municipio);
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
        <polygon
          points={[...faixas.map((f, i) => `${x(i)},${y(f.p90)}`), ...faixas.map((f, i) => `${x(i)},${y(f.p10)}`).reverse()].join(" ")}
          style={{ fill: "var(--faixa)" }}
        />
        {(["p90", "p10"] as const).map((chave) => (
          <polyline
            key={chave}
            points={faixas.map((f, i) => `${x(i)},${y(f[chave])}`).join(" ")}
            style={{ fill: "none", stroke: "var(--alvor)", strokeWidth: 1.5 }}
          />
        ))}
        {caminhos.map((d, i) => (
          <path key={faixas[i]!.ano} className="ponto" d={d} style={{ fill: "var(--serie)", fillOpacity: 0.5, transitionDelay: `${i * 90}ms` }} />
        ))}
        {perto && <circle cx={perto.cx} cy={perto.cy} r={4} style={{ fill: "var(--serie)", stroke: "var(--papel)", strokeWidth: 1.5, pointerEvents: "none" }} />}
        {[
          { f: primeiro, i: 0, lado: -1 },
          { f: ultimo, i: faixas.length - 1, lado: 1 },
        ].map(({ f, i, lado }) => {
          const xx = x(i) + lado * (largEspalhar / 2 + 12);
          return (
            <g key={f.ano}>
              <line x1={xx} x2={xx} y1={y(f.p90)} y2={y(f.p10)} style={{ stroke: "var(--alvor-texto)", strokeWidth: 1.5 }} />
              <text
                x={xx + lado * 6}
                y={(y(f.p90) + y(f.p10)) / 2 + 4}
                textAnchor={lado < 0 ? "end" : "start"}
                style={{ fill: "var(--alvor-texto)", fontWeight: 700, fontSize: 12 }}
              >
                {numero(f.amplitude, 1)}
              </text>
            </g>
          );
        })}
        {faixas.map((f, i) =>
          i % passo === 0 || i === faixas.length - 1 ? (
            <text key={f.ano} x={x(i)} y={H - 8} textAnchor="middle">
              {f.ano}
            </text>
          ) : null,
        )}
      </svg>
    </div>
  );
}
