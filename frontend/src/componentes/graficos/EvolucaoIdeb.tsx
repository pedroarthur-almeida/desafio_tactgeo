/**
 * Evolução do IDEB em painéis pequenos, um por etapa, todos na mesma escala: o município
 * em linha cheia, a UF e o Brasil como referência. Rótulos no fim das linhas, sem legenda.
 */

import type { PontoDaEvolucao } from "../../hooks/useFichaMunicipio";
import { numero } from "../../util/formato";
import { useLargura } from "../../util/ganchos";
import { espalhar } from "../../util/rotulos";
import { useDica } from "../Dica";

export interface PainelDaEvolucao {
  titulo: string;
  pontos: PontoDaEvolucao[];
  /** Observação curta, como a rede usada para a UF. */
  nota?: string;
}

export interface EvolucaoIdebProps {
  paineis: PainelDaEvolucao[];
  nomeMunicipio: string;
  siglaUf: string;
  /** Etapa escolhida nos filtros, destacada. */
  destaque: number;
}

const SERIES = [
  { chave: "municipio", cor: "var(--alvor)", largura: 2.8, traco: undefined },
  { chave: "uf", cor: "var(--serie)", largura: 1.8, traco: "5 4" },
  { chave: "brasil", cor: "var(--texto-3)", largura: 1.6, traco: "2 4" },
] as const;

function Painel({ painel, min, max, nomes, ativo }: Readonly<{ painel: PainelDaEvolucao; min: number; max: number; nomes: Record<string, string>; ativo: boolean }>) {
  const [ref, largura] = useLargura<HTMLDivElement>(300);
  const dica = useDica();
  const { pontos } = painel;
  const W = largura;
  const H = 190;
  const esq = 26;
  const dir = 44;
  const topo = 10;
  const base = 24;
  const anos = pontos.map((p) => p.ano);
  const a0 = anos[0] ?? 2005;
  const a1 = anos[anos.length - 1] ?? 2025;
  const x = (ano: number) => esq + ((ano - a0) / Math.max(1, a1 - a0)) * (W - esq - dir);
  const y = (v: number) => topo + ((max - v) / (max - min)) * (H - topo - base);
  const marcas = [];
  for (let v = Math.ceil(min); v <= max; v += 2) marcas.push(v);
  const ultimo = (chave: "municipio" | "uf" | "brasil") => [...pontos].reverse().find((p) => p[chave] !== null);
  const finais = SERIES.map((s) => ultimo(s.chave));
  const rotulosY = espalhar(
    finais.map((p, i) => (p ? y(p[SERIES[i]!.chave]!) : -100 - i * 20)),
    12,
  );

  return (
    <div className={`painel-evolucao ${ativo ? "ativo" : ""}`}>
      <div className="painel-evolucao-titulo">
        {painel.titulo}
        {painel.nota && <small>{painel.nota}</small>}
      </div>
      <div ref={ref}>
        {pontos.length === 0 ? (
          <p className="sem-resultado">Sem IDEB publicado nesta etapa.</p>
        ) : (
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Evolução do IDEB, ${painel.titulo}`}>
            {marcas.map((v) => (
              <g key={v}>
                <line className="grade" x1={esq} x2={W - dir} y1={y(v)} y2={y(v)} />
                <text x={esq - 6} y={y(v) + 4} textAnchor="end">
                  {v}
                </text>
              </g>
            ))}
            {[a0, a1].map((a) => (
              <text key={a} x={x(a)} y={H - 6} textAnchor={a === a0 ? "start" : "end"}>
                {a}
              </text>
            ))}
            {[...SERIES].reverse().map((s) => {
              const k = SERIES.indexOf(s);
              // Segmentos só entre edições consecutivas com valor: um buraco na série fica visível.
              const comValor = pontos.filter((p) => p[s.chave] !== null);
              const caminho = comValor.map((p, i) => `${i === 0 || anos.indexOf(p.ano) - anos.indexOf(comValor[i - 1]!.ano) > 1 ? "M" : "L"}${x(p.ano).toFixed(1)} ${y(p[s.chave]!).toFixed(1)}`).join(" ");
              const fim = ultimo(s.chave);
              return (
                <g key={s.chave}>
                  <path d={caminho} style={{ fill: "none", stroke: s.cor, strokeWidth: s.largura, strokeDasharray: s.traco, strokeLinejoin: "round", strokeLinecap: "round" }} />
                  {s.chave === "municipio" && comValor.map((p) => <circle key={p.ano} cx={x(p.ano)} cy={y(p.municipio!)} r={2.6} style={{ fill: s.cor }} />)}
                  {fim && (
                    <text x={x(fim.ano) + 6} y={rotulosY[k]! + 4} style={{ fill: s.chave === "municipio" ? "var(--texto)" : "var(--texto-2)", fontWeight: s.chave === "municipio" ? 700 : 500 }}>
                      {numero(fim[s.chave], 1)}
                    </text>
                  )}
                </g>
              );
            })}
            {pontos.map((p) => (
              <rect
                key={p.ano}
                x={x(p.ano) - (W - esq - dir) / Math.max(1, pontos.length - 1) / 2}
                y={topo}
                width={(W - esq - dir) / Math.max(1, pontos.length - 1)}
                height={H - topo - base}
                fill="transparent"
                onMouseMove={(e) =>
                  dica.mostrar(
                    <>
                      <b>
                        {painel.titulo}, {p.ano}
                      </b>
                      {SERIES.map((s) => (
                        <div key={s.chave}>
                          {nomes[s.chave]}: {numero(p[s.chave], 1)}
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
        )}
      </div>
    </div>
  );
}

export function EvolucaoIdeb({ paineis, nomeMunicipio, siglaUf, destaque }: Readonly<EvolucaoIdebProps>) {
  const valores = paineis.flatMap((p) => p.pontos.flatMap((q) => [q.municipio, q.uf, q.brasil])).filter((v): v is number => v !== null);
  // Escala comum aos três painéis, em números pares para as marcas ficarem iguais.
  const min = Math.max(0, Math.floor(Math.min(...valores, 10) / 2) * 2);
  const max = Math.min(10, Math.ceil(Math.max(...valores, 0) / 2) * 2);
  const nomes = { municipio: nomeMunicipio, uf: siglaUf, brasil: "Brasil" };
  return (
    <>
      <div className="legenda-grafico">
        <span>
          <i style={{ background: "var(--alvor)" }} /> {nomeMunicipio}
        </span>
        <span>
          <i className="tracejada" style={{ borderColor: "var(--serie)" }} /> {siglaUf}
        </span>
        <span>
          <i className="pontilhada" style={{ borderColor: "var(--texto-3)" }} /> Brasil
        </span>
      </div>
      <div className="paineis-evolucao">
        {paineis.map((p, i) => (
          <Painel key={p.titulo} painel={p} min={min} max={max === min ? min + 2 : max} nomes={nomes} ativo={i === destaque} />
        ))}
      </div>
    </>
  );
}
