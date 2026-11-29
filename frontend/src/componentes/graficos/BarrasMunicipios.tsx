/**
 * Barras horizontais com os municípios de maior valor: o nome à esquerda, a barra e o
 * número à direita, com um detalhe opcional (por exemplo, a proporção). Clique abre o município.
 */

import { numero } from "../../util/formato";

export interface BarraMunicipio {
  municipio: number;
  nome: string;
  valor: number;
  /** Texto curto ao lado do número, como "62% dos alunos". */
  detalhe?: string;
}

export function BarrasMunicipios({
  itens,
  formatar = (v) => numero(v),
  aoSelecionar,
}: {
  itens: BarraMunicipio[];
  formatar?: (valor: number) => string;
  aoSelecionar: (codigo: number) => void;
}) {
  const maior = Math.max(...itens.map((i) => i.valor), 1);
  return (
    <ol className="barras-municipios">
      {itens.map((item) => (
        <li key={item.municipio}>
          <button onClick={() => aoSelecionar(item.municipio)}>
            <span className="nome">{item.nome}</span>
            <span className="trilho">
              <span className="barra" style={{ width: `${(100 * item.valor) / maior}%` }} />
            </span>
            <span className="valor num">
              {formatar(item.valor)}
              {item.detalhe && <small>{item.detalhe}</small>}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
