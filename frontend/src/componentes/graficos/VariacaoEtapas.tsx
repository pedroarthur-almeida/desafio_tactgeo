/**
 * Variação percentual das matrículas por etapa, em barras divergentes a partir do zero:
 * ganho para a direita, perda para a esquerda, com o número de matrículas ao lado.
 */

import { comSinal, deltaAbreviado } from "../../util/formato";

export interface VariacaoEtapa {
  rotulo: string;
  percentual: number;
  delta: number;
}

export function VariacaoEtapas({ itens }: { itens: VariacaoEtapa[] }) {
  const maior = Math.max(...itens.map((i) => Math.abs(i.percentual)), 1);
  return (
    <ul className="variacao-etapas">
      {itens.map((item) => {
        const largura = (50 * Math.abs(item.percentual)) / maior;
        const ganho = item.percentual >= 0;
        return (
          <li key={item.rotulo}>
            <span className="nome">{item.rotulo}</span>
            <span className="eixo">
              <span
                className={`barra ${ganho ? "ganho" : "perda"}`}
                style={ganho ? { left: "50%", width: `${largura}%` } : { right: "50%", width: `${largura}%` }}
              />
            </span>
            <span className={`valor num ${ganho ? "ganho" : "perda"}`}>
              {comSinal(item.percentual, 1)}%<small>{deltaAbreviado(item.delta)}</small>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
