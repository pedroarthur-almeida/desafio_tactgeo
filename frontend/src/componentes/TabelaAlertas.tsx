/**
 * Mapa de calor dos alertas: linhas agrupadas pelo número de alertas, colunas só para os
 * alertas que existem no recorte, e a cor de cada célula proporcional à gravidade.
 */

import { Fragment, useState } from "react";

import { ALERTAS, type LinhaDeAlertas } from "../hooks/useOndeAgir";
import { abreviado, numero } from "../util/formato";

export interface TabelaAlertasProps {
  linhas: LinhaDeAlertas[];
  porAlerta: number[];
  aoSelecionar: (codigo: number) => void;
}

const INICIAIS = 20;

export function TabelaAlertas({ linhas, porAlerta, aoSelecionar }: Readonly<TabelaAlertasProps>) {
  const [todas, setTodas] = useState(false);
  const colunas = ALERTAS.map((a, i) => ({ a, i })).filter(({ i }) => porAlerta[i]! > 0);
  const omitidas = ALERTAS.filter((_, i) => porAlerta[i] === 0).map((a) => a.titulo.toLowerCase());
  const comAlerta = linhas.filter((l) => l.total > 0);
  const visiveis = todas ? comAlerta : comAlerta.slice(0, INICIAIS);
  const grupos = [...new Set(visiveis.map((l) => l.total))];

  return (
    <div className="tabela-alertas">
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
                <th key={a.chave} scope="col" title={a.criterio}>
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
                  .map(({ municipio: m, celulas }) => (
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
                            className="ativo"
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
                          <td key={a.chave} className="vazio" />
                        );
                      })}
                    </tr>
                  ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <div className="rodape-tabela">
        {comAlerta.length > INICIAIS && (
          <button className="link-botao" onClick={() => setTodas(!todas)}>
            {todas ? "Mostrar menos" : `Ver todos os ${numero(comAlerta.length)} municípios com alerta`}
          </button>
        )}
        <span>{omitidas.length > 0 && `Sem ocorrências neste recorte: ${omitidas.join(", ")}.`}</span>
      </div>
    </div>
  );
}
