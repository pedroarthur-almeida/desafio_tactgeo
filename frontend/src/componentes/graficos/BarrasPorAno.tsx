/**
 * Barras pequenas de um percentual ao longo dos anos, com o valor em cada barra.
 * O último ano (o da edição escolhida) vem em destaque; os anteriores, apagados.
 * Desenhado na largura real da coluna: a altura e o texto não mudam com a tela.
 */

import { numero } from "../../util/formato";
import { useLargura } from "../../util/ganchos";

export interface BarrasPorAnoProps {
  pontos: { ano: number; valor: number }[];
  /** Anos com valor que destoa dos vizinhos: barra só com contorno tracejado. */
  atipicos?: number[];
  /** Descrição para leitores de tela. */
  rotulo: string;
}

export function BarrasPorAno({ pontos, rotulo, atipicos = [] }: Readonly<BarrasPorAnoProps>) {
  const [ref, W] = useLargura<HTMLDivElement>(320);
  const H = 120;
  const topo = 20;
  const base = H - 22;
  const passo = W / pontos.length;
  const largura = Math.min(40, passo * 0.5);
  // Escala de 0 a 100: é um percentual, e a barra precisa partir do zero.
  const y = (v: number) => base - ((base - topo) * Math.max(0, Math.min(100, v))) / 100;
  return (
    <div ref={ref}>
      <svg className="barras-ano" width={W} height={H} role="img" aria-label={rotulo}>
        <line className="base" x1={0} x2={W} y1={base} y2={base} />
        {pontos.map((p, i) => {
          const cx = passo * i + passo / 2;
          const altura = Math.max(base - y(p.valor), 2);
          const atual = i === pontos.length - 1;
          // Só o topo arredondado: a barra parte reta da linha de base.
          const r = Math.min(4, altura / 2, largura / 2);
          const x0 = cx - largura / 2;
          const y0 = base - altura;
          const d = `M${x0},${base} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + largura - r} Q${x0 + largura},${y0} ${x0 + largura},${y0 + r} V${base} Z`;
          return (
            <g key={p.ano} className={[atual && "atual", atipicos.includes(p.ano) && "atipico"].filter(Boolean).join(" ") || undefined}>
              <title>{`${p.ano}: ${numero(p.valor)}%${atipicos.includes(p.ano) ? " (destoa dos anos vizinhos)" : ""}`}</title>
              <path d={d} />
              <text className="valor" x={cx} y={y0 - 6} textAnchor="middle">
                {numero(p.valor)}%
              </text>
              <text className="ano" x={cx} y={H - 5} textAnchor="middle">
                {p.ano}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
