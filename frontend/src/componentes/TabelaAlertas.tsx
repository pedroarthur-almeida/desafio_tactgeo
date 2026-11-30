/**
 * Mapa de calor dos alertas: linhas agrupadas pelo número de alertas, colunas só para os
 * alertas que existem no recorte, e a cor de cada célula proporcional à gravidade.
 */

import { Fragment, useRef, useState } from "react";

import { ALERTAS, type Alerta, type LinhaDeAlertas } from "../hooks/useOndeAgir";
import { abreviado, numero } from "../util/formato";
import { Paginacao } from "./Paginacao";

export interface TabelaAlertasProps {
  linhas: LinhaDeAlertas[];
  porAlerta: number[];
  aoSelecionar: (codigo: number) => void;
  /** Alerta escolhido (nos botões acima da tabela ou nos cartões): só quem o tem, com a coluna em destaque. */
  filtro?: number | null;
  /** Escolhe um alerta, ou nenhum (null). */
  aoFiltrar?: (alerta: number | null) => void;
}

/** Filtros por alerta logo acima da tabela, no mesmo padrão dos filtros rápidos do Explorar. */
function FiltrosDeAlerta({
  colunas,
  porAlerta,
  filtro,
  aoFiltrar,
}: Readonly<{ colunas: { a: Alerta; i: number }[]; porAlerta: number[]; filtro: number | null; aoFiltrar: (alerta: number | null) => void }>) {
  return (
    <div className="filtros-rapidos filtros-alerta" role="group" aria-label="Filtrar por alerta">
      <span>Filtrar:</span>
      <button className={`chip ${filtro === null ? "ativo" : ""}`} aria-pressed={filtro === null} onClick={() => aoFiltrar(null)}>
        Todos os alertas
      </button>
      {colunas.map(({ a, i }) => (
        <button key={a.chave} className={`chip ${filtro === i ? "ativo" : ""}`} aria-pressed={filtro === i} onClick={() => aoFiltrar(filtro === i ? null : i)}>
          {a.titulo} <small>{numero(porAlerta[i])}</small>
        </button>
      ))}
    </div>
  );
}

/** Filtro ativo no rodapé da tabela, perto da paginação: não some de vista depois de rolar. */
function AvisoDoFiltro({ filtro, total, aoLimpar }: Readonly<{ filtro: number; total: number; aoLimpar?: () => void }>) {
  return (
    <p className="filtro-alerta">
      Filtro: só os {numero(total)} {total === 1 ? "município" : "municípios"} com o alerta <b>{ALERTAS[filtro]!.titulo.toLowerCase()}</b>.{" "}
      {aoLimpar && (
        <button className="link-botao" onClick={aoLimpar}>
          Ver todos os alertas
        </button>
      )}
    </p>
  );
}

const POR_PAGINA = 25;

export function TabelaAlertas({ linhas, porAlerta, aoSelecionar, filtro = null, aoFiltrar }: Readonly<TabelaAlertasProps>) {
  const [pagina, setPagina] = useState(1);
  const topo = useRef<HTMLDivElement>(null);
  const colunas = ALERTAS.map((a, i) => ({ a, i })).filter(({ i }) => porAlerta[i]! > 0);
  const omitidas = ALERTAS.filter((_, i) => porAlerta[i] === 0).map((a) => a.titulo.toLowerCase());
  const comAlerta = linhas.filter((l) => l.total > 0);
  // Se o recorte encolheu, a página não passa da última.
  const atual = Math.min(pagina, Math.max(1, Math.ceil(comAlerta.length / POR_PAGINA)));
  const visiveis = comAlerta.slice((atual - 1) * POR_PAGINA, atual * POR_PAGINA);
  const grupos = [...new Set(visiveis.map((l) => l.total))];
  const mudarPagina = (p: number) => {
    setPagina(p);
    topo.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="tabela-alertas" ref={topo}>
      {aoFiltrar && <FiltrosDeAlerta colunas={colunas} porAlerta={porAlerta} filtro={filtro} aoFiltrar={aoFiltrar} />}
      <div className="rolagem">
        <table>
          <thead>
            <tr>
              <th scope="col" className="mun">
                Município
              </th>
              <th scope="col" className="num">
                Alunos
              </th>
              {colunas.map(({ a, i }) => (
                <th key={a.chave} scope="col" title={a.criterio} className={i === filtro ? "filtrada" : undefined}>
                  <span>{a.titulo}</span>
                  <small>{a.unidade}</small>
                  <small className="contagem">
                    {numero(porAlerta[i])} {porAlerta[i] === 1 ? "município" : "municípios"}
                  </small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grupos.map((total) => (
              <Fragment key={total}>
                <tr className="grupo">
                  <th colSpan={colunas.length + 2} scope="colgroup">
                    {total} {total === 1 ? "alerta" : "alertas"}
                    <span>
                      {numero(comAlerta.filter((l) => l.total === total).length)}{" "}
                      {comAlerta.filter((l) => l.total === total).length === 1 ? "município" : "municípios"}
                    </span>
                  </th>
                </tr>
                {visiveis
                  .filter((l) => l.total === total)
                  .map(({ municipio: m, celulas, valores }) => (
                    <tr
                      key={m.municipio}
                      onClick={() => aoSelecionar(m.municipio)}
                      tabIndex={0}
                      onKeyDown={(e) => e.key === "Enter" && aoSelecionar(m.municipio)}
                    >
                      <th scope="row" className="mun">
                        {m.municipio_nome}
                      </th>
                      <td className="num">{abreviado(m.alunos)}</td>
                      {colunas.map(({ a, i }) => {
                        const c = celulas[i];
                        const intensidade = c ? Math.round(30 + 70 * c.gravidade) : 0;
                        return c ? (
                          <td
                            key={a.chave}
                            className={i === filtro ? "ativo filtrada" : "ativo"}
                            title={`${a.titulo}: ${c.texto}`}
                            // Texto escuro sobre o âmbar forte; nas células fracas, a cor do tema
                            // (no escuro, o âmbar fraco é quase marrom e o texto escuro sumia).
                            style={{
                              background: `color-mix(in srgb, var(--alvor) ${intensidade}%, var(--superficie))`,
                              color: intensidade >= 65 ? "#1c1f26" : "var(--texto)",
                            }}
                          >
                            {c.texto}
                          </td>
                        ) : (
                          // Fora do limite: o valor do município, em cinza; "sem dado" quando a fonte não traz.
                          <td
                            key={a.chave}
                            className={valores[i] === null ? "fora sem-dado" : "fora"}
                            title={valores[i] === null ? `${a.titulo}: sem dado na fonte` : `${a.titulo}: ${valores[i]}, dentro do limite`}
                          >
                            {valores[i] ?? "sem dado"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <Paginacao pagina={atual} total={comAlerta.length} porPagina={POR_PAGINA} aoMudar={mudarPagina} rotulo="municípios com alerta" />
      {filtro !== null && comAlerta.length > POR_PAGINA && (
        <AvisoDoFiltro filtro={filtro} total={comAlerta.length} aoLimpar={aoFiltrar ? () => aoFiltrar(null) : undefined} />
      )}
      {omitidas.length > 0 && (
        <div className="rodape-tabela">
          <span>Sem ocorrências neste recorte: {omitidas.join(", ")}.</span>
        </div>
      )}
    </div>
  );
}
