/**
 * Ensino regular da rede pública e da privada com base 100 no primeiro ano. Linhas finas
 * tracejadas mostram o Brasil para comparação; os rótulos ficam no fim de cada linha.
 */

import { base100 } from "../../hooks/useDemografia";
import { marcasDoEixo, numero } from "../../util/formato";
import { useLargura } from "../../util/ganchos";
import { useDica } from "../Dica";

interface PontoRede {
  ano: number;
  regular_publica: number;
  regular_privada: number;
}

export interface IndiceRedesProps {
  serie: PontoRede[];
  /** Série do Brasil; omitida quando o recorte já é o Brasil. */
  brasil?: PontoRede[];
  desenhar: boolean;
}

interface Linha {
  chave: string;
  rotulo: string;
  cor: string;
  valores: number[];
  absolutos: number[];
  brasil: boolean;
}

/** Afasta rótulos que ficariam um sobre o outro, mantendo a ordem vertical. */
function espalhar(posicoes: number[], minimo: number): number[] {
  const ordem = posicoes.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p);
  for (let k = 1; k < ordem.length; k++) {
    if (ordem[k]!.p - ordem[k - 1]!.p < minimo) ordem[k]!.p = ordem[k - 1]!.p + minimo;
  }
  const saida = [...posicoes];
  ordem.forEach(({ p, i }) => (saida[i] = p));
  return saida;
}

export function IndiceRedes({ serie, brasil, desenhar }: Readonly<IndiceRedesProps>) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const dica = useDica();
  const anos = serie.map((p) => p.ano);
  const linhas: Linha[] = [
    { chave: "privada", rotulo: "Privada", cor: "var(--rede-privada)", valores: base100(serie.map((p) => p.regular_privada)), absolutos: serie.map((p) => p.regular_privada), brasil: false },
    { chave: "publica", rotulo: "Pública", cor: "var(--rede-publica)", valores: base100(serie.map((p) => p.regular_publica)), absolutos: serie.map((p) => p.regular_publica), brasil: false },
    ...(brasil
      ? [
          { chave: "privada-br", rotulo: "Privada, Brasil", cor: "var(--rede-privada)", valores: base100(brasil.map((p) => p.regular_privada)), absolutos: brasil.map((p) => p.regular_privada), brasil: true },
          { chave: "publica-br", rotulo: "Pública, Brasil", cor: "var(--rede-publica)", valores: base100(brasil.map((p) => p.regular_publica)), absolutos: brasil.map((p) => p.regular_publica), brasil: true },
        ]
      : []),
  ];

  const W = largura;
  const H = Math.round(Math.min(380, Math.max(260, W * 0.58)));
  const esq = 36;
  const dir = Math.min(130, W * 0.28);
  const topo = 14;
  const base = 28;
  const todos = linhas.flatMap((l) => l.valores).concat(100);
  const marcas = marcasDoEixo(Math.min(...todos), Math.max(...todos), 4);
  const min = marcas[0]!;
  const max = marcas[marcas.length - 1]!;
  const x = (i: number) => esq + (i / Math.max(1, anos.length - 1)) * (W - esq - dir);
  const y = (v: number) => topo + ((max - v) / (max - min)) * (H - topo - base);
  const rotulosY = espalhar(
    linhas.map((l) => y(l.valores[l.valores.length - 1]!)),
    15,
  );
  const comprimento = W * 1.5;

  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Matrículas do ensino regular na rede pública e na privada, com base 100 no primeiro ano">
        {marcas.map((v) => (
          <g key={v}>
            <line className="grade" x1={esq} x2={W - dir + 8} y1={y(v)} y2={y(v)} style={v === 100 ? { stroke: "var(--texto-3)" } : undefined} />
            <text x={esq - 8} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {anos.map((a, i) => (
          <text key={a} x={x(i)} y={H - 8} textAnchor="middle">
            {a}
          </text>
        ))}

        {linhas.map((l, k) => {
          const pontos = l.valores.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
          const fim = l.valores[l.valores.length - 1]!;
          return (
            <g key={l.chave}>
              <polyline
                points={pontos}
                style={{
                  fill: "none",
                  stroke: l.cor,
                  strokeWidth: l.brasil ? 1.5 : 3,
                  strokeOpacity: l.brasil ? 0.55 : 1,
                  strokeLinejoin: "round",
                  strokeLinecap: "round",
                  strokeDasharray: l.brasil ? "5 5" : comprimento,
                  strokeDashoffset: l.brasil || desenhar ? 0 : comprimento,
                  transition: "stroke-dashoffset 1.2s ease",
                }}
              />
              {!l.brasil &&
                l.valores.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={3.5} style={{ fill: l.cor, stroke: "var(--papel)", strokeWidth: 2 }} />)}
              <text
                x={W - dir + 14}
                y={rotulosY[k]! + 4}
                style={l.brasil ? { fill: "var(--texto-3)" } : { fill: "var(--texto)", fontWeight: 700, fontSize: 12.5 }}
              >
                {l.rotulo} {numero(fim, 1)}
              </text>
            </g>
          );
        })}

        {anos.map((a, i) => (
          <rect
            key={a}
            x={x(i) - (W - esq - dir) / Math.max(1, anos.length - 1) / 2}
            y={topo}
            width={(W - esq - dir) / Math.max(1, anos.length - 1)}
            height={H - topo - base}
            fill="transparent"
            onMouseMove={(e) =>
              dica.mostrar(
                <>
                  <b>{a}</b>
                  {linhas
                    .filter((l) => !l.brasil)
                    .map((l) => (
                      <div key={l.chave}>
                        {l.rotulo}: {numero(l.absolutos[i])} matrículas <span className="c">({numero(l.valores[i], 1)})</span>
                      </div>
                    ))}
                </>,
                e,
              )
            }
            onMouseLeave={dica.esconder}
          />
        ))}
      </svg>
    </div>
  );
}
