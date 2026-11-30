/**
 * Tabela ordenável de municípios com barras dentro das células: o número continua legível
 * e a barra mostra, de relance, onde o valor está em relação aos outros.
 */

import { useMemo, useRef, useState } from "react";

import { COLUNAS, escalaDaColuna, posicoes, type Coluna, type LinhaExplorar, type Ordem } from "../hooks/useExplorar";
import { Paginacao } from "./Paginacao";

export interface TabelaExplorarProps {
  linhas: LinhaExplorar[];
  /** Todas as linhas do recorte, para a escala das barras não mudar com a busca. */
  referencia: LinhaExplorar[];
  ordem: Ordem;
  aoOrdenar: (ordem: Ordem) => void;
  comUf: boolean;
  aoSelecionar: (codigo: number) => void;
  /** Colunas sem sentido no recorte (comparação por riqueza e alertas com menos de 10 municípios). */
  ocultas?: string[];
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

export function TabelaExplorar({ linhas, referencia, ordem, aoOrdenar, comUf, aoSelecionar, ocultas = [] }: Readonly<TabelaExplorarProps>) {
  const colunas = COLUNAS.filter((c) => !ocultas.includes(c.chave));
  const [pagina, setPagina] = useState(1);
  const topo = useRef<HTMLDivElement>(null);
  const escalas = useMemo(() => Object.fromEntries(COLUNAS.map((c) => [c.chave, escalaDaColuna(referencia, c)])), [referencia]);
  // Posições calculadas na lista inteira: a 3ª página começa no 101º, com os empates certos.
  const todasAsPosicoes = useMemo(() => posicoes(linhas, ordem.coluna), [linhas, ordem.coluna]);
  const atual = Math.min(pagina, Math.max(1, Math.ceil(linhas.length / POR_PAGINA)));
  const inicio = (atual - 1) * POR_PAGINA;
  const visiveis = linhas.slice(inicio, inicio + POR_PAGINA);
  const posicao = todasAsPosicoes.slice(inicio, inicio + POR_PAGINA);
  const mudarPagina = (p: number) => {
    setPagina(p);
    topo.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const ordenar = (chave: string) =>
    aoOrdenar(ordem.coluna === chave ? { coluna: chave, crescente: !ordem.crescente } : { coluna: chave, crescente: chave === "nome" });

  const seta = (chave: string) => (ordem.coluna === chave ? (ordem.crescente ? "↑" : "↓") : "");
  const ariaSort = (chave: string) => (ordem.coluna === chave ? (ordem.crescente ? "ascending" : "descending") : "none");

  return (
    <div className="tabela-explorar" ref={topo}>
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
              {colunas.map((c) => (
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
                {colunas.map((c) => (
                  <Celula key={c.chave} coluna={c} valor={c.valor(l)} escala={escalas[c.chave] ?? 1} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {linhas.length === 0 && <p className="sem-resultado">Nenhum município com esses filtros.</p>}
      </div>
      <Paginacao pagina={atual} total={linhas.length} porPagina={POR_PAGINA} aoMudar={mudarPagina} />
    </div>
  );
}
