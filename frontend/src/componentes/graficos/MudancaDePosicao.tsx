/**
 * Quantos municípios perdem ou ganham posição dos anos iniciais para os anos finais, em
 * faixas de 10 pontos. Perdas à esquerda (laranja), ganhos à direita (azul), mediana marcada.
 */

import type { LinhaTrajetoria } from "../../api/tipos";
import { comSinal, numero, percentil } from "../../util/formato";
import { useLargura } from "../../util/ganchos";
import { diferencaNoAno } from "../../hooks/useAprendizagem";
import { useDica } from "../Dica";

export interface MudancaDePosicaoProps {
  linhas: LinhaTrajetoria[];
  perdaRelevante: number;
}

const FAIXA = 10;
const LIMITE = 60;

export function MudancaDePosicao({ linhas, perdaRelevante }: Readonly<MudancaDePosicaoProps>) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const dica = useDica();
  if (linhas.length < 2) return null;

  const mudancas = linhas.map((l) => ({ l, d: diferencaNoAno(l) }));
  const faixas = Array.from({ length: (2 * LIMITE) / FAIXA }, (_, i) => -LIMITE + i * FAIXA).map((inicio) => {
    const dentro = mudancas.filter(({ d }) => {
      const c = Math.max(-LIMITE, Math.min(LIMITE - 0.001, d));
      return c >= inicio && c < inicio + FAIXA;
    });
    return { inicio, dentro: dentro.sort((a, b) => a.d - b.d) };
  });
  const maximo = Math.max(...faixas.map((f) => f.dentro.length), 1);
  const mediana = percentil(
    mudancas.map((m) => m.d),
    0.5,
  );

  const W = largura;
  const H = 300;
  const [esq, dir, topo, base] = [36, 16, 30, 44];
  const x = (v: number) => esq + ((v + LIMITE) / (2 * LIMITE)) * (W - esq - dir);
  const y = (n: number) => topo + (1 - n / maximo) * (H - topo - base);
  const larg = (W - esq - dir) / faixas.length;

  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Distribuição da mudança de posição entre anos iniciais e finais">
        {[0, Math.round(maximo / 2), maximo].map((v) => (
          <g key={v}>
            <line className="grade" x1={esq} x2={W - dir} y1={y(v)} y2={y(v)} />
            <text x={esq - 8} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {faixas.map((f, i) => {
          const centro = f.inicio + FAIXA / 2;
          const cor = f.inicio + FAIXA <= -perdaRelevante + 0.001 ? "var(--alvor)" : f.inicio >= perdaRelevante ? "var(--serie)" : "var(--neutro)";
          return (
            <rect
              key={f.inicio}
              className="ponto"
              x={esq + i * larg + 1}
              y={y(f.dentro.length)}
              width={Math.max(1, larg - 2)}
              height={H - base - y(f.dentro.length)}
              rx={3}
              style={{ fill: cor, transitionDelay: `${i * 40}ms` }}
              onMouseMove={(e) =>
                dica.mostrar(
                  <>
                    <b>
                      {f.dentro.length} {f.dentro.length === 1 ? "município" : "municípios"}
                    </b>{" "}
                    <span className="c">
                      ({comSinal(f.inicio, 0)} a {comSinal(f.inicio + FAIXA, 0)} posições)
                    </span>
                    {f.dentro.length > 0 && (
                      <>
                        <br />
                        {f.dentro
                          .slice(0, 4)
                          .map(({ l }) => l.municipio_nome)
                          .join(", ")}
                        {f.dentro.length > 4 ? "…" : ""}
                      </>
                    )}
                  </>,
                  e,
                )
              }
              onMouseLeave={dica.esconder}
            >
              <title>{`${centro}`}</title>
            </rect>
          );
        })}
        <line x1={x(0)} x2={x(0)} y1={topo - 6} y2={H - base} style={{ stroke: "var(--texto-2)", strokeWidth: 1 }} />
        <line x1={x(mediana)} x2={x(mediana)} y1={topo - 14} y2={H - base} style={{ stroke: "var(--texto)", strokeWidth: 2, strokeDasharray: "5 4" }} />
        <text x={x(mediana) + 6} y={topo - 4} style={{ fill: "var(--texto)", fontWeight: 700, fontSize: 12 }}>
          mediana {comSinal(mediana, 0)}
        </text>
        {[-LIMITE, -40, -20, 0, 20, 40, LIMITE].map((v) => (
          <text key={v} x={x(v)} y={H - base + 16} textAnchor="middle">
            {v === 0 ? "0" : comSinal(v, 0)}
          </text>
        ))}
        <text x={esq} y={H - 6} style={{ fill: "var(--alvor-texto)", fontWeight: 600 }}>
          ← perde posição nos anos finais
        </text>
        <text x={W - dir} y={H - 6} textAnchor="end" style={{ fill: "var(--serie)", fontWeight: 600 }}>
          ganha posição nos anos finais →
        </text>
      </svg>
      <div className="grafico-sub" style={{ marginTop: 4 }}>
        {numero(mudancas.filter((m) => m.d > 0).length)} de {numero(mudancas.length)} municípios ficam mais bem colocados nos anos finais do que nos iniciais.
      </div>
    </div>
  );
}
