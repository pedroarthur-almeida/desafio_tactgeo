/**
 * O município ao lado do IDEB típico de municípios com a mesma riqueza e dos municípios parecidos que
 * chegaram mais longe. Linhas verticais marcam a UF e o Brasil.
 */

import type { Par } from "../../api/tipos";
import { numero } from "../../util/formato";
import { useLargura } from "../../util/ganchos";

export interface ComparacaoParesProps {
  nome: string;
  ideb: number;
  esperado: number | null;
  pares: Par[];
  uf: { sigla: string; ideb: number | null };
  brasil: number | null;
  aoAbrir: (codigo: number) => void;
}

export function ComparacaoPares({ nome, ideb, esperado, pares, uf, brasil, aoAbrir }: Readonly<ComparacaoParesProps>) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const linhas = [
    { chave: "mun", rotulo: nome, valor: ideb, tipo: "municipio" as const },
    ...(esperado !== null ? [{ chave: "esp", rotulo: "Típico da mesma riqueza", valor: esperado, tipo: "esperado" as const }] : []),
    ...pares.map((p) => ({ chave: String(p.municipio), rotulo: p.municipio_nome, valor: p.ideb, tipo: "par" as const, codigo: p.municipio })),
  ];
  const W = largura;
  const esq = Math.min(190, W * 0.38);
  const dir = 44;
  const topo = 40;
  const altura = 34;
  const H = topo + linhas.length * altura + 6;
  const referencias = [
    { rotulo: uf.sigla, valor: uf.ideb },
    { rotulo: "Brasil", valor: brasil },
  ].filter((r): r is { rotulo: string; valor: number } => r.valor !== null);
  const max = Math.min(10, Math.ceil(Math.max(...linhas.map((l) => l.valor), ...referencias.map((r) => r.valor)) + 0.5));
  const x = (v: number) => esq + (v / max) * (W - esq - dir);

  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`IDEB de ${nome} comparado ao típico da mesma riqueza e a municípios parecidos`}>
        {linhas.map((l, i) => {
          const cy = topo + i * altura + altura / 2;
          const clicavel = l.tipo === "par";
          return (
            <g
              key={l.chave}
              style={clicavel ? { cursor: "pointer" } : undefined}
              onClick={clicavel ? () => aoAbrir((l as { codigo: number }).codigo) : undefined}
              className={clicavel ? "linha-par" : undefined}
            >
              <text
                x={esq - 10}
                y={cy + 4}
                textAnchor="end"
                style={{ fill: l.tipo === "municipio" ? "var(--texto)" : "var(--texto-2)", fontWeight: l.tipo === "municipio" ? 700 : 500, fontSize: 12 }}
              >
                {l.rotulo}
                {clicavel ? " →" : ""}
              </text>
              <rect
                x={esq}
                y={cy - 9}
                width={Math.max(2, x(l.valor) - esq)}
                height={18}
                rx={3}
                style={
                  l.tipo === "esperado"
                    ? { fill: "transparent", stroke: "var(--texto-3)", strokeDasharray: "4 3" }
                    : { fill: l.tipo === "municipio" ? "var(--alvor)" : "var(--serie)", opacity: l.tipo === "municipio" ? 1 : 0.75 }
                }
              />
              <text x={x(l.valor) + 6} y={cy + 4} style={{ fill: "var(--texto)", fontWeight: 700, fontSize: 12 }}>
                {numero(l.valor, 1)}
              </text>
            </g>
          );
        })}
        {referencias.map((r, i) => {
          // Rótulos próximos vão um acima do outro, em vez de se sobreporem.
          const perto = i === 1 && Math.abs(x(r.valor) - x(referencias[0]!.valor)) < 80;
          return (
            <g key={r.rotulo}>
              <line x1={x(r.valor)} x2={x(r.valor)} y1={perto ? topo - 22 : topo - 8} y2={H - 4} style={{ stroke: "var(--texto-3)", strokeDasharray: "2 3" }} />
              <text x={x(r.valor)} y={perto ? topo - 26 : topo - 12} textAnchor="middle">
                {r.rotulo} {numero(r.valor, 1)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
