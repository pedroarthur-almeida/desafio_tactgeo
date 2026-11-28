/**
 * Onde agir: municípios onde duas necessidades se somam (resultado abaixo do esperado para a
 * renda e falta de internet na escola) e os que mais superam o esperado, como referência.
 */

import { useCallback, useMemo, useState } from "react";

import { useResumo } from "../api/consultas";
import { CabecalhoAnalise } from "../componentes/CabecalhoAnalise";
import { AcimaDoEsperado } from "../componentes/graficos/AcimaDoEsperado";
import { Prioridade } from "../componentes/graficos/Prioridade";
import { Insight } from "../componentes/Insight";
import { ListaMunicipios } from "../componentes/ListaMunicipios";
import { PainelMunicipio } from "../componentes/PainelMunicipio";
import { ETAPAS, REDES, useFiltros } from "../filtros";
import { percentualSemInternet, useOndeAgir } from "../hooks/useOndeAgir";
import { abreviado, comSinal, numero } from "../util/formato";
import { de, em } from "./panorama/textos";

const maiuscula = (texto: string) => texto.replace(/^./, (c) => c.toUpperCase());

export function OndeAgir() {
  const [filtros] = useFiltros();
  const resumo = useResumo(filtros.uf);
  const d = useOndeAgir(filtros);
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const selecionar = useCallback((codigo: number) => setSelecionado(codigo), []);
  const fechar = useCallback(() => setSelecionado(null), []);
  const codigosPrioritarios = useMemo(() => new Set(d.prioritarios.map((l) => l.municipio)), [d.prioritarios]);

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
  const n = d.prioritarios.length;
  const melhor = d.referencias[0];
  const linhaSelecionada = selecionado !== null ? (d.linhas.find((l) => l.municipio === selecionado) ?? null) : null;

  return (
    <>
      <CabecalhoAnalise
        sobrelinha={`Onde agir ${em(nome)} · ${etapa} · rede ${rede} · ${filtros.ano}`}
        titulo={
          n
            ? `${maiuscula(em(nome))}, ${numero(n)} ${n === 1 ? "município soma" : "municípios somam"} resultado abaixo do esperado e escolas sem internet.`
            : `${maiuscula(em(nome))}, nenhum município soma resultado abaixo do esperado e falta de internet.`
        }
        lead={`Prioridade aqui é onde o IDEB fica pelo menos 0,3 ponto abaixo do de municípios de mesma riqueza ${em(nome)} e onde metade ou mais dos alunos da rede estuda em escola sem internet. Do outro lado, os municípios que mais superam o esperado mostram o que é possível com a mesma renda.`}
        numeros={[
          { valor: numero(n), descricao: <><b>municípios prioritários</b>, com as duas necessidades ao mesmo tempo</> },
          { valor: abreviado(d.semInternetPrioritarios), descricao: <><b>alunos sem internet</b> nesses municípios</> },
          ...(melhor
            ? [{ valor: comSinal(melhor.diferenca_do_esperado_na_uf), descricao: <><b>{melhor.municipio_nome}</b> supera o esperado para a própria renda por essa margem</> }]
            : []),
        ]}
      />

      <section className="secao">
        <Insight
          ordem={1}
          id="onde-agir-1"
          tag="Prioridade"
          titulo={n ? `${numero(n)} municípios precisam de atenção em duas frentes ao mesmo tempo` : "Nenhum município soma as duas necessidades"}
          destaque={`${numero(d.semInternetTotal ? (d.semInternetPrioritarios / d.semInternetTotal) * 100 : 0)}%`}
          legendaDestaque={`dos alunos sem internet ${de(nome)} estão nesses ${numero(n)} municípios`}
          texto={
            n ? (
              <>
                Cada círculo é um município, do tamanho da sua rede. Os laranja estão no canto em que o resultado é baixo para a renda e a maioria dos alunos
                estuda sem internet. A lista abaixo do gráfico começa pelos que têm mais alunos sem conexão.
              </>
            ) : (
              <>Onde o resultado fica abaixo do esperado, a maioria dos alunos já tem internet na escola; o problema está em outro lugar.</>
            )
          }
          acao="Conectar as escolas desses municípios ataca uma carência concreta onde o resultado já está abaixo do que a renda permitiria."
          grafico={() => ({
            titulo: "Falta de internet × resultado em relação ao esperado",
            sub: "Cada círculo é um município; o tamanho é o número de alunos da rede.",
            corpo: (
              <>
                <Prioridade linhas={d.comDados} prioritarios={codigosPrioritarios} aoSelecionar={selecionar} />
                {n > 0 && (
                  <ListaMunicipios
                    itens={d.prioritarios.map((l) => ({
                      municipio: l.municipio,
                      municipio_nome: l.municipio_nome,
                      detalhe: `${numero(percentualSemInternet(l)! * 100)}% sem internet · ${comSinal(l.diferenca_do_esperado_na_uf)}`,
                    }))}
                    aoSelecionar={selecionar}
                  />
                )}
              </>
            ),
          })}
        />

        {melhor && (
          <Insight
            ordem={2}
            id="onde-agir-2"
            tag="Referências"
            titulo={`${melhor.municipio_nome} e outros ${numero(d.referencias.length - 1)} municípios mostram o que é possível com a mesma renda`}
            destaque={comSinal(melhor.diferenca_do_esperado_na_uf)}
            legendaDestaque={`ponto de IDEB acima do esperado em ${melhor.municipio_nome}, a maior diferença ${de(nome)}`}
            texto={
              <>
                O esperado compara cada município com outros de mesma riqueza {em(nome)}. Quem fica muito acima dele tem práticas que valem ser conhecidas;
                abra o painel de um município para ver com quem ele se parece.
              </>
            }
            acao="Visitas e troca de experiências entre redes parecidas costumam render mais do que comparar com capitais ou estados ricos."
            grafico={() => ({
              titulo: "Os 10 municípios que mais superam o esperado",
              sub: "Anel: IDEB esperado para a renda. Ponto: IDEB observado. À direita, a diferença.",
              corpo: <AcimaDoEsperado linhas={d.referencias} aoSelecionar={selecionar} />,
            })}
          />
        )}
      </section>

      <PainelMunicipio municipio={linhaSelecionada} desigualdade={undefined} aoFechar={fechar} aoSelecionar={selecionar} />
    </>
  );
}
