/**
 * IDEB das 27 UFs na edição escolhida e na anterior, da maior para a menor: um círculo vazio
 * na edição anterior, um cheio na atual e a linha entre eles mostra quanto cada uma andou.
 * O recorte fica em destaque, e a linha tracejada marca o Brasil.
 */

import { numero, comSinal } from "../../util/formato";
import { useLargura } from "../../util/ganchos";
import { useDica } from "../Dica";

export interface UfNoGrafico {
  sigla: string;
  nome: string;
  ideb: number;
  anterior: number | null;
}

const ALTURA_DA_LINHA = 19;

export function ComparacaoUfs({
  ufs,
  destaque,
  brasil,
  anoAnterior,
}: {
  ufs: UfNoGrafico[];
  destaque: string | null;
  brasil: number | null;
  anoAnterior: number;
}) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const dica = useDica();
  if (ufs.length < 2) return null;

  const W = largura;
  const [esq, dir, topo, base] = [34, 46, 8, 26];
  const H = topo + base + ufs.length * ALTURA_DA_LINHA;
  const valores = ufs.flatMap((u) => [u.ideb, u.anterior ?? u.ideb]).concat(brasil ?? []);
  const minimo = Math.floor(Math.min(...valores) * 2) / 2;
  const maximo = Math.ceil(Math.max(...valores) * 2) / 2;
  const x = (v: number) => esq + ((v - minimo) / (maximo - minimo)) * (W - esq - dir);
  const y = (i: number) => topo + i * ALTURA_DA_LINHA + ALTURA_DA_LINHA / 2;
  const marcas = Array.from({ length: Math.round((maximo - minimo) * 2) + 1 }, (_, i) => minimo + i * 0.5).filter((_, i, a) => a.length <= 9 || i % 2 === 0);

  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`IDEB das ${ufs.length} UFs`} className="comparacao-ufs">
        {marcas.map((v) => (
          <g key={v}>
            <line className="grade" x1={x(v)} x2={x(v)} y1={topo} y2={H - base} />
            <text x={x(v)} y={H - 8} textAnchor="middle">
              {numero(v, 1)}
            </text>
          </g>
        ))}
        {brasil !== null && (
          <g className="referencia-brasil">
            <line x1={x(brasil)} x2={x(brasil)} y1={topo - 4} y2={H - base} />
            <text x={x(brasil) + 4} y={H - base - 4}>
              Brasil {numero(brasil, 1)}
            </text>
          </g>
        )}
        {ufs.map((u, i) => {
          const em = u.sigla === destaque;
          return (
            <g
              key={u.sigla}
              className={`linha-uf ${em ? "em-destaque" : ""}`}
              onMouseMove={(e) =>
                dica.mostrar(
                  <>
                    <b>{u.nome}</b>
                    <br />
                    IDEB <b>{numero(u.ideb, 1)}</b>
                    {u.anterior !== null && (
                      <span className="c">
                        {" "}
                        ({numero(u.anterior, 1)} em {anoAnterior}, {comSinal(u.ideb - u.anterior)})
                      </span>
                    )}
                  </>,
                  e,
                )
              }
              onMouseLeave={dica.esconder}
            >
              <rect className="faixa-uf" x={0} y={y(i) - ALTURA_DA_LINHA / 2} width={W} height={ALTURA_DA_LINHA} />
              <text x={esq - 8} y={y(i) + 4} textAnchor="end" className="sigla">
                {u.sigla}
              </text>
              {u.anterior !== null && <line className="caminho" x1={x(u.anterior)} x2={x(u.ideb)} y1={y(i)} y2={y(i)} />}
              {u.anterior !== null && <circle className="antes" cx={x(u.anterior)} cy={y(i)} r={3.2} />}
              <circle className="agora" cx={x(u.ideb)} cy={y(i)} r={em ? 5 : 4} />
              {/* Valor escrito só no recorte e nos extremos; os outros, na dica. */}
              {(em || i === 0 || i === ufs.length - 1) && (
                <text x={x(Math.max(u.ideb, u.anterior ?? u.ideb)) + 9} y={y(i) + 4} className="valor">
                  {numero(u.ideb, 1)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
