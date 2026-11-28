/**
 * Barras divergentes por porte do município: quanto a rede pública e a privada
 * contribuíram para a variação do ensino regular (em % do total do primeiro ano) e o
 * saldo. Barras da privada compensando as da pública indicam troca de rede.
 */

import type { PorteComSaldo } from "../../hooks/useDemografia";
import { comSinal, marcasDoEixo, numero } from "../../util/formato";
import { useLargura } from "../../util/ganchos";
import { useDica } from "../Dica";

export interface SaldoPorPorteProps {
  portes: PorteComSaldo[];
  anoInicial: number;
  anoFinal: number;
  selecionado: string | null;
  aoSelecionar?: (porte: string) => void;
}

const ROTULO_CURTO: Record<string, string> = {
  ate_10_mil: "Até 10 mil hab.",
  "10_a_20_mil": "10 a 20 mil",
  "20_a_50_mil": "20 a 50 mil",
  "50_a_100_mil": "50 a 100 mil",
  "100_a_500_mil": "100 a 500 mil",
  "500_mil_ou_mais": "500 mil ou mais",
};

/** Segmentos empilhados a partir do zero: negativos para a esquerda, positivos para a direita. */
function segmentos(p: PorteComSaldo) {
  let neg = 0;
  let pos = 0;
  return [
    { rede: "publica", valor: p.contribuicaoPublica },
    { rede: "privada", valor: p.contribuicaoPrivada },
  ].map((s) => {
    const inicio = s.valor < 0 ? neg : pos;
    const fim = inicio + s.valor;
    if (s.valor < 0) neg = fim;
    else pos = fim;
    return { ...s, inicio, fim };
  });
}

export function SaldoPorPorte({ portes, anoInicial, anoFinal, selecionado, aoSelecionar }: Readonly<SaldoPorPorteProps>) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const dica = useDica();
  const estreito = largura < 520;

  const W = largura;
  const esq = estreito ? 92 : 128;
  const dir = estreito ? 52 : 76;
  const topo = 34;
  const linha = 40;
  const H = topo + portes.length * linha + 26;
  const extremos = portes.flatMap((p) => segmentos(p).map((s) => s.fim)).concat(0);
  const marcas = marcasDoEixo(Math.min(...extremos), Math.max(...extremos), estreito ? 3 : 5);
  const min = marcas[0]!;
  const max = marcas[marcas.length - 1]!;
  const x = (v: number) => esq + ((v - min) / (max - min)) * (W - esq - dir);
  const alturaBarra = 16;

  return (
    <div ref={ref}>
      <div className="legenda-grafico">
        <span>
          <i style={{ background: "var(--rede-publica)" }} /> Rede pública
        </span>
        <span>
          <i style={{ background: "var(--rede-privada)" }} /> Rede privada
        </span>
        <span>
          <i className="losango" /> Saldo
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Variação do ensino regular por porte do município, ${anoInicial} a ${anoFinal}`}>
        {marcas.map((v) => (
          <g key={v}>
            <line className="grade" x1={x(v)} x2={x(v)} y1={topo - 6} y2={H - 22} style={v === 0 ? { stroke: "var(--texto-3)" } : undefined} />
            <text x={x(v)} y={H - 6} textAnchor="middle">
              {comSinal(v, 0)}%
            </text>
          </g>
        ))}
        <text x={W} y={topo - 14} textAnchor="end">
          privada no total
        </text>

        {portes.map((p, i) => {
          const cy = topo + i * linha + linha / 2;
          const ativo = selecionado === p.porte;
          return (
            <g
              key={p.porte}
              className="ponto"
              style={{ transitionDelay: `${i * 0.08}s`, cursor: aoSelecionar ? "pointer" : undefined }}
              onClick={() => aoSelecionar?.(p.porte)}
              onMouseMove={(e) =>
                dica.mostrar(
                  <>
                    <b>
                      {ROTULO_CURTO[p.porte]} · {p.municipios} {p.municipios === 1 ? "município" : "municípios"}
                    </b>
                    <br />
                    Pública: {numero(p.publica_inicial)} → {numero(p.publica_final)} ({comSinal(p.variacao_publica, 1)}%)
                    <br />
                    Privada: {numero(p.privada_inicial)} → {numero(p.privada_final)} ({comSinal(p.variacao_privada, 1)}%)
                    <br />
                    <span className="c">Saldo do ensino regular: {comSinal(p.saldo, 1)}%</span>
                  </>,
                  e,
                )
              }
              onMouseLeave={dica.esconder}
            >
              <rect x={0} y={cy - linha / 2 + 2} width={W} height={linha - 4} rx={8} style={{ fill: ativo ? "var(--faixa)" : "transparent" }} />
              <text x={esq - 12} y={cy - (estreito ? 0 : 3)} textAnchor="end" style={{ fill: "var(--texto)", fontWeight: ativo ? 700 : 600, fontSize: 12 }}>
                {ROTULO_CURTO[p.porte]}
              </text>
              {!estreito && (
                <text x={esq - 12} y={cy + 11} textAnchor="end">
                  {p.municipios} {p.municipios === 1 ? "município" : "municípios"}
                </text>
              )}
              {segmentos(p).map((s) => (
                <rect
                  key={s.rede}
                  x={x(Math.min(s.inicio, s.fim))}
                  y={cy - alturaBarra / 2}
                  width={Math.abs(x(s.fim) - x(s.inicio))}
                  height={alturaBarra}
                  style={{ fill: s.rede === "publica" ? "var(--rede-publica)" : "var(--rede-privada)" }}
                />
              ))}
              <path
                d={`M${x(p.saldo)} ${cy - 8} l6 8 l-6 8 l-6 -8 Z`}
                style={{ fill: "var(--texto)", stroke: "var(--papel)", strokeWidth: 1.5 }}
              />
              <text x={W} y={cy + 4} textAnchor="end" style={{ fill: "var(--texto-2)", fontWeight: 600 }}>
                {numero(p.participacao_privada, 1)}%
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
