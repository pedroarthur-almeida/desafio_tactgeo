/**
 * Tabela ordenável de municípios com barras dentro das células: o número continua legível
 * e a barra mostra, de relance, onde o valor está em relação aos outros.
 */

import { useMemo, useState } from "react";

import { COLUNAS, escalaDaColuna, posicoes, type Coluna, type LinhaExplorar, type Ordem } from "../hooks/useExplorar";
import { numero } from "../util/formato";

export interface TabelaExplorarProps {
  linhas: LinhaExplorar[];
  /** Todas as linhas do recorte, para a escala das barras não mudar com a busca. */
  referencia: LinhaExplorar[];
  ordem: Ordem;
  aoOrdenar: (ordem: Ordem) => void;
  comUf: boolean;
  aoSelecionar: (codigo: number) => void;
}

const POR_PAGINA = 50;

function Celula({ coluna, valor, escala }: Readonly<{ coluna: Coluna; valor: number | null; escala: number }>) {
  if (valor === null) return <td className="num vazio-explorar">—</td>;
  if (!coluna.barra) return <td className="num">{coluna.formato(valor)}</td>;
  const fracao = Math.min(1, Math.abs(valor) / escala);
  // Barra numa trilha própria, à esquerda do número: nunca passa por cima do texto.
  const barra =
    coluna.barra === "escala" ? (
      <span className="barra" style={{ width: `${fracao * 100}%` }} />
    ) : valor !== 0 ? (
      <span className={`barra ${valor > 0 ? "ganho" : "perda"}`} style={{ [valor > 0 ? "left" : "right"]: "50%", width: `${fracao * 50}%` }} />
    ) : null;
  return (
    <td className="num">
      <span className="com-barra">
        <span className={`trilha ${coluna.barra}`} aria-hidden="true">
          {barra}
        </span>
        <span className="valor">{coluna.formato(valor)}</span>
      </span>
    </td>
  );
}

export function TabelaExplorar({ linhas, referencia, ordem, aoOrdenar, comUf, aoSelecionar }: Readonly<TabelaExplorarProps>) {
  const [limite, setLimite] = useState(POR_PAGINA);
  const escalas = useMemo(() => Object.fromEntries(COLUNAS.map((c) => [c.chave, escalaDaColuna(referencia, c)])), [referencia]);
  const visiveis = linhas.slice(0, limite);
  const posicao = useMemo(() => posicoes(visiveis, ordem.coluna), [visiveis, ordem.coluna]);

  const ordenar = (chave: string) =>
    aoOrdenar(ordem.coluna === chave ? { coluna: chave, crescente: !ordem.crescente } : { coluna: chave, crescente: chave === "nome" });

  const seta = (chave: string) => (ordem.coluna === chave ? (ordem.crescente ? "↑" : "↓") : "");
  const ariaSort = (chave: string) => (ordem.coluna === chave ? (ordem.crescente ? "ascending" : "descending") : "none");

  return (
    <div className="tabela-explorar">
      <div className="rolagem">
        <table>
          <thead>
            <tr>
              <th scope="col" className="pos">
                #
              </th>
              <th scope="col" className="mun" aria-sort={ariaSort("nome")}>
                <button onClick={() => ordenar("nome")}>Município {seta("nome")}</button>
              </th>
              {comUf && (
                <th scope="col" className="uf">
                  UF
                </th>
              )}
              {COLUNAS.map((c) => (
                <th key={c.chave} scope="col" title={c.dica} aria-sort={ariaSort(c.chave)} className={ordem.coluna === c.chave ? "ativa" : undefined}>
                  <button onClick={() => ordenar(c.chave)}>
                    <span>
                      {c.rotulo} {seta(c.chave)}
                    </span>
                    {c.unidade && <small>{c.unidade}</small>}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visiveis.map((l, i) => (
              <tr key={l.municipio} tabIndex={0} onClick={() => aoSelecionar(l.municipio)} onKeyDown={(e) => e.key === "Enter" && aoSelecionar(l.municipio)}>
                <td className="pos">{posicao[i]}</td>
                <th scope="row" className="mun">
                  {l.municipio_nome}
                </th>
                {comUf && <td className="uf">{l.uf}</td>}
                {COLUNAS.map((c) => (
                  <Celula key={c.chave} coluna={c} valor={c.valor(l)} escala={escalas[c.chave] ?? 1} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {linhas.length === 0 && <p className="sem-resultado">Nenhum município com esses filtros.</p>}
      </div>
      {linhas.length > limite && (
        <div className="rodape-tabela">
          <button className="link-botao" onClick={() => setLimite(limite + POR_PAGINA * 4)}>
            Mostrar mais {numero(Math.min(POR_PAGINA * 4, linhas.length - limite))} de {numero(linhas.length - limite)} restantes
          </button>
        </div>
      )}
    </div>
  );
}
