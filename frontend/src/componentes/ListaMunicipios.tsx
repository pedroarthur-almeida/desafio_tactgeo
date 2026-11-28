/** Lista de municípios em etiquetas clicáveis; mostra os oito primeiros e abre o resto sob demanda. */

import { useState } from "react";

export interface ItemDaLista {
  municipio: number;
  municipio_nome: string;
  /** Valor curto mostrado ao lado do nome, já formatado. */
  detalhe: string;
}

export interface ListaMunicipiosProps {
  itens: ItemDaLista[];
  aoSelecionar: (codigo: number) => void;
  visiveisDeInicio?: number;
}

export function ListaMunicipios({ itens, aoSelecionar, visiveisDeInicio = 8 }: Readonly<ListaMunicipiosProps>) {
  const [todos, setTodos] = useState(false);
  const visiveis = todos ? itens : itens.slice(0, visiveisDeInicio);
  return (
    <div className="chips">
      {visiveis.map((item) => (
        <button key={item.municipio} className="chip" onClick={() => aoSelecionar(item.municipio)}>
          <b>{item.municipio_nome}</b> <span>{item.detalhe}</span>
        </button>
      ))}
      {itens.length > visiveisDeInicio && (
        <button className="link-botao" onClick={() => setTodos(!todos)}>
          {todos ? "Mostrar menos" : `Ver todos os ${itens.length}`}
        </button>
      )}
    </div>
  );
}
