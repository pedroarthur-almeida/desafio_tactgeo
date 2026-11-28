/**
 * Cascata das matrículas: o zero é o total do primeiro ano; cada etapa soma ou subtrai,
 * e a última barra é o saldo. Mostra de onde vem a variação, não só o tamanho dela.
 */

import type { DegrauDaCascata } from "../../hooks/useDemografia";
import { comSinal, deltaAbreviado, marcasDoEixo, numero, percentualComSinal } from "../../util/formato";
import { useLargura } from "../../util/ganchos";
import { useDica } from "../Dica";

export interface CascataProps {
  degraus: DegrauDaCascata[];
  anoInicial: number;
  anoFinal: number;
}

export function Cascata({ degraus, anoInicial, anoFinal }: Readonly<CascataProps>) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const dica = useDica();
  const saldo = degraus[degraus.length - 1]!.ate;
  const regulares = degraus.filter((d) => d.regular);
  const saldoRegular = regulares[regulares.length - 1]!.ate;

  const W = largura;
  const H = Math.round(Math.min(400, Math.max(280, W * 0.6)));
  const esq = 58;
  const dir = 10;
  const topo = 26;
  const base = 62;
  const valores = degraus.flatMap((d) => [d.de, d.ate]).concat(0);
  // Folga abaixo da barra mais baixa para os rótulos não encostarem nos nomes das etapas.
  const folga = (Math.max(...valores) - Math.min(...valores)) * 0.12;
  const marcas = marcasDoEixo(Math.min(...valores) - folga, Math.max(...valores), 4);
  const min = marcas[0]!;
  const max = marcas[marcas.length - 1]!;
  const y = (v: number) => topo + ((max - v) / (max - min)) * (H - topo - base);
  const colunas = degraus.length + 1;
  const largColuna = (W - esq - dir) / colunas;
  const larg = Math.min(64, largColuna * 0.62);
  const cx = (i: number) => esq + largColuna * (i + 0.5);

  const barras = [
    ...degraus.map((d, i) => ({ chave: d.chave, curto: d.curto, de: d.de, ate: d.ate, i, d })),
    { chave: "saldo", curto: "Saldo", de: 0, ate: saldo, i: degraus.length, d: null },
  ];

  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Variação das matrículas por etapa de ${anoInicial} a ${anoFinal}; saldo de ${deltaAbreviado(saldo)}`}>
        {marcas.map((v) => (
          <g key={v}>
            <line className="grade" x1={esq} x2={W - dir} y1={y(v)} y2={y(v)} style={v === 0 ? { stroke: "var(--texto-3)" } : undefined} />
            <text x={esq - 8} y={y(v) + 4} textAnchor="end">
              {v === 0 ? anoInicial : deltaAbreviado(v)}
            </text>
          </g>
        ))}

        {barras.slice(0, -1).map((b) => (
          <line
            key={`ligacao-${b.chave}`}
            x1={cx(b.i) + larg / 2}
            x2={cx(b.i + 1) - larg / 2}
            y1={y(b.ate)}
            y2={y(b.ate)}
            style={{ stroke: "var(--texto-3)", strokeDasharray: "3 3" }}
          />
        ))}

        {barras.map((b) => {
          const positivo = b.ate >= b.de;
          const topoBarra = y(Math.max(b.de, b.ate));
          const altura = Math.max(2, Math.abs(y(b.de) - y(b.ate)));
          const cor = b.d === null ? "var(--texto-2)" : positivo ? "var(--ganho)" : "var(--perda)";
          const delta = b.ate - b.de;
          const rotuloY = positivo ? topoBarra - 8 : topoBarra + altura + 15;
          return (
            <g
              key={b.chave}
              className="ponto"
              style={{ transitionDelay: `${b.i * 0.12}s` }}
              onMouseMove={(e) =>
                dica.mostrar(
                  b.d ? (
                    <>
                      <b>{b.d.curto === "EJA" ? "EJA" : b.d.curto}</b>
                      <br />
                      {numero(b.d.inicial)} em {anoInicial}, {numero(b.d.inicial + b.d.delta)} em {anoFinal}
                      <br />
                      <span className="c">
                        {deltaAbreviado(b.d.delta)} · {comSinal(b.d.percentual, 1)}%
                      </span>
                    </>
                  ) : (
                    <>
                      <b>Saldo</b>
                      <br />
                      {deltaAbreviado(saldo)} matrículas de {anoInicial} a {anoFinal}
                    </>
                  ),
                  e,
                )
              }
              onMouseLeave={dica.esconder}
            >
              <rect x={cx(b.i) - larg / 2} y={topoBarra} width={larg} height={altura} rx={3} style={{ fill: cor }} />
              <text x={cx(b.i)} y={rotuloY} textAnchor="middle" style={{ fill: "var(--texto)", fontWeight: 700, fontSize: 12 }}>
                {deltaAbreviado(delta)}
              </text>
              {b.d && b.d.percentual !== null && (
                <text x={cx(b.i)} y={rotuloY + (positivo ? -14 : 14)} textAnchor="middle">
                  {percentualComSinal(b.d.percentual)}
                </text>
              )}
              <text x={cx(b.i)} y={H - base + 18} textAnchor="middle" style={{ fill: "var(--texto-2)", fontWeight: 600 }}>
                {b.curto}
              </text>
            </g>
          );
        })}

        {/* Chave sob as etapas do ensino regular, com o saldo delas. */}
        <path
          d={`M${cx(0) - larg / 2} ${H - base + 28} v6 H${cx(regulares.length - 1) + larg / 2} v-6`}
          style={{ fill: "none", stroke: "var(--texto-3)" }}
        />
        <text x={(cx(0) + cx(regulares.length - 1)) / 2} y={H - base + 50} textAnchor="middle" style={{ fill: "var(--texto)", fontWeight: 600 }}>
          Ensino regular: {deltaAbreviado(saldoRegular)}
        </text>
      </svg>
    </div>
  );
}
