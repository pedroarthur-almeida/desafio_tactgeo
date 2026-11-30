/**
 * Onde agir: síntese das outras análises. Reúne os alertas de cada município numa tabela e
 * ordena pelos que acumulam mais problemas ao mesmo tempo.
 */

import { useCallback, useState } from "react";

import { useResumo } from "../api/consultas";
import { AvisoCobertura } from "../componentes/AvisoCobertura";
import { CabecalhoAnalise } from "../componentes/CabecalhoAnalise";
import { PainelMunicipio } from "../componentes/PainelMunicipio";
import { TabelaAlertas } from "../componentes/TabelaAlertas";
import { ETAPAS, REDES, useFiltros } from "../filtros";
import { ALERTAS, useOndeAgir } from "../hooks/useOndeAgir";
import { abreviado, numero } from "../util/formato";
import { de, em } from "./visao-geral/textos";

const maiuscula = (texto: string) => texto.replace(/^./, (c) => c.toUpperCase());

export function OndeAgir() {
  const [filtros] = useFiltros();
  const resumo = useResumo(filtros.uf);
  const d = useOndeAgir(filtros);
  const [selecionado, setSelecionado] = useState<number | null>(null);
  // Alerta escolhido num cartão: a tabela mostra só os municípios com ele.
  const [soAlerta, setSoAlerta] = useState<number | null>(null);
  const selecionar = useCallback((codigo: number) => setSelecionado(codigo), []);
  const fechar = useCallback(() => setSelecionado(null), []);

  const erro = d.erro ?? resumo.error;
  if (erro) {
    return (
      <div className="aviso" role="alert">
        <h2>Não foi possível carregar a análise</h2>
        <p>{erro.message}</p>
      </div>
    );
  }
  if (d.carregando || !resumo.data) return <div className="carregando" aria-busy="true" />;

  const nome = resumo.data.recorte.nome;
  const etapa = ETAPAS.find((e) => e.valor === filtros.etapa)!.rotulo.toLowerCase();
  const rede = REDES.find((r) => r.valor === filtros.rede)!.rotulo.toLowerCase();
  const tresOuMais = d.alertas.filter((a) => a.total >= 3);
  const doisOuMais = d.alertas.filter((a) => a.total >= 2);
  const alunosTres = tresOuMais.reduce((s, a) => s + (a.municipio.alunos ?? 0), 0);
  const maisComum = d.porAlerta.indexOf(Math.max(...d.porAlerta));
  const linhaSelecionada = selecionado !== null ? (d.linhas.find((l) => l.municipio === selecionado) ?? null) : null;

  return (
    <>
      <CabecalhoAnalise
        sobrelinha={`Onde agir ${em(nome)} · ${etapa} · rede ${rede} · ${filtros.ano}`}
        titulo={
          tresOuMais.length
            ? `${maiuscula(em(nome))}, ${numero(tresOuMais.length)} ${tresOuMais.length === 1 ? "município acumula" : "municípios acumulam"} três ou mais alertas ao mesmo tempo.`
            : d.alertas.length === 0
              ? `${maiuscula(em(nome))}, nenhum município tem IDEB nesta etapa e rede para avaliar.`
              : `${maiuscula(em(nome))}, nenhum município acumula três alertas; ${
                  doisOuMais.length === 0 ? "nenhum soma dois" : doisOuMais.length === 1 ? "um soma dois" : `${numero(doisOuMais.length)} somam dois`
                }.`
        }
        lead={
          d.linhas.length === 0
            ? "Os alertas comparam o IDEB, a nota e as matrículas de cada município: sem o IDEB por município, não há o que avaliar. O aviso abaixo explica o motivo e o que escolher."
            : "Esta aba junta, município por município, os sinais de problema que as outras abas mostram um de cada vez. Um alerta sozinho pode ter explicação local; vários ao mesmo tempo mostram por onde começar. A tabela vem nessa ordem: primeiro quem acumula mais."
        }
        numeros={
          d.linhas.length === 0
            ? []
            : [
                {
                  valor: numero(tresOuMais.length),
                  descricao: (
                    <>
                      <b>municípios com três alertas ou mais</b>, onde estudam {abreviado(alunosTres)} alunos
                    </>
                  ),
                },
                {
                  valor: numero(doisOuMais.length),
                  descricao: (
                    <>
                      <b>municípios com dois alertas ou mais</b>
                    </>
                  ),
                },
                ...(d.porAlerta[maisComum]
                  ? [
                      {
                        valor: numero(d.porAlerta[maisComum]),
                        descricao: (
                          <>
                            <b>municípios com o alerta mais comum</b>: {ALERTAS[maisComum]!.titulo.toLowerCase()}
                          </>
                        ),
                      },
                    ]
                  : []),
              ]
        }
      />

      <AvisoCobertura doRecorte={de(nome)} temDistribuicao={false} />

      {d.alertas.length > 0 && (
        <section className="secao">
          <div className="secao-cabeca">
            <h2>
              Os seis alertas
              <span>Cada um vem de uma análise do painel e tem um limite fixo, igual para todos os municípios.</span>
            </h2>
          </div>
          <ul className="alertas-explicados">
            {ALERTAS.map((a, i) => (
              <li key={a.chave}>
                <b>{a.titulo}</b>
                <span className="criterio">{a.criterio}.</span>
                <span>{a.porque}</span>
                {(d.porAlerta[i] ?? 0) > 0 ? (
                  <button
                    className="link-botao"
                    aria-pressed={soAlerta === i}
                    onClick={() => {
                      setSoAlerta(soAlerta === i ? null : i);
                      document.getElementById("tabela-alertas")?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                  >
                    {soAlerta === i ? "Mostrando na tabela" : `Ver os ${numero(d.porAlerta[i]!)} ${d.porAlerta[i] === 1 ? "município" : "municípios"} →`}
                  </button>
                ) : (
                  <small>Nenhum município neste recorte</small>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {d.alertas.length > 0 && (
        <section className="secao" id="tabela-alertas">
          <div className="secao-cabeca">
            <h2>
              Municípios por número de alertas
              <span>Agrupados pelo número de alertas e, em cada grupo, do caso mais grave para o menos grave.</span>
            </h2>
            <div className="legenda-gravidade">
              <div className="barra-gravidade" aria-hidden="true" />
              <div className="rotulos-gravidade">
                <span>no limite</span>
                <span>muito além do limite</span>
              </div>
              <p>
                Cada célula preenchida é um alerta ativo; a cor mostra quão longe do limite o município está. Clique num município para abrir o resumo dele.
              </p>
            </div>
          </div>
          {soAlerta !== null && (
            <p className="filtro-alerta">
              Só os {numero(d.porAlerta[soAlerta]!)} municípios com o alerta <b>{ALERTAS[soAlerta]!.titulo.toLowerCase()}</b>.{" "}
              <button className="link-botao" onClick={() => setSoAlerta(null)}>
                Ver todos
              </button>
            </p>
          )}
          <TabelaAlertas
            linhas={soAlerta === null ? d.alertas : d.alertas.filter((a) => a.celulas[soAlerta])}
            porAlerta={d.porAlerta}
            aoSelecionar={selecionar}
          />
        </section>
      )}

      <PainelMunicipio municipio={linhaSelecionada} desigualdade={undefined} aoFechar={fechar} aoSelecionar={selecionar} />
    </>
  );
}
