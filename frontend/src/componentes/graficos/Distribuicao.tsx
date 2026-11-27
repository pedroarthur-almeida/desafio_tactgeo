/**
 * IDEB de cada município em cada edição (pontos) com a faixa dos 10% piores aos 10%
 * melhores. Mostra a distribuição se abrindo ou se fechando ao longo do tempo.
 */

import type { Desigualdade } from "../../api/tipos";
import { useLargura } from "../../util/ganchos";
import { numero } from "../../util/formato";
import { useDica } from "../Dica";

/** Deslocamento horizontal estável por município e ano, para os pontos não se sobreporem. */
function espalhar(codigo: number, ano: number): number {
  const h = ((codigo * 2654435761 + ano * 40503) % 4294967296) / 4294967296;
  return h - 0.5;
}

export function Distribuicao({ dados, aoSelecionar }: { dados: Desigualdade; aoSelecionar: (codigo: number) => void }) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const dica = useDica();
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
  const todos = faixas.flatMap((f) => [f.p10, f.p90]);
  const minimo = Math.max(0, Math.floor(Math.min(...todos, ...dados.municipios.flatMap((m) => Object.values(m.serie)))) - 0.5);
  const maximo = Math.min(10, Math.ceil(Math.max(...todos, ...dados.municipios.flatMap((m) => Object.values(m.serie)))) + 0.5);
  const y = (v: number) => topo + (1 - (v - minimo) / (maximo - minimo)) * (H - topo - base);
  const passo = W < 520 ? 2 : 1;
  const largEspalhar = Math.min(34, ((W - esq - dir - 2 * folga) / faixas.length) * 0.7);
  const primeiro = faixas[0]!;
  const ultimo = faixas[faixas.length - 1]!;

  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`IDEB dos municípios de ${primeiro.ano} a ${ultimo.ano}`}>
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
        {faixas.map((f, i) =>
          dados.municipios.map((m, k) => {
            const v = m.serie[String(f.ano)];
            if (v === undefined) return null;
            return (
              <circle
                key={`${m.municipio}-${f.ano}`}
                className="ponto"
                cx={x(i) + espalhar(m.municipio, f.ano) * largEspalhar}
                cy={y(v)}
                r={2.3}
                style={{ fill: "var(--serie)", fillOpacity: 0.5, transitionDelay: `${i * 90 + (k % 20) * 6}ms` }}
                onClick={() => aoSelecionar(m.municipio)}
                onMouseMove={(e) =>
                  dica.mostrar(
                    <>
                      <b>{m.municipio_nome}</b>
                      <br />
                      IDEB {f.ano}: <b>{numero(v, 1)}</b>
                    </>,
                    e,
                  )
                }
                onMouseLeave={dica.esconder}
              />
            );
          }),
        )}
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
