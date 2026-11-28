/**
 * Demografia e escola: como as matrículas mudaram desde o primeiro Censo Escolar da série,
 * por etapa, por rede e por porte do município. Não usa os filtros de etapa e de rede: a
 * análise compara justamente as etapas e as redes.
 */

import { useCallback, useState } from "react";

import { ErroApi } from "../api/cliente";
import { useResumo } from "../api/consultas";
import { CabecalhoAnalise } from "../componentes/CabecalhoAnalise";
import { Cascata } from "../componentes/graficos/Cascata";
import { IndiceRedes } from "../componentes/graficos/IndiceRedes";
import { SaldoPorPorte } from "../componentes/graficos/SaldoPorPorte";
import { Insight } from "../componentes/Insight";
import { ListaMunicipios } from "../componentes/ListaMunicipios";
import { PainelMunicipio } from "../componentes/PainelMunicipio";
import { useFiltros } from "../filtros";
import { useDemografia } from "../hooks/useDemografia";
import { comSinal, deltaAbreviado, numero } from "../util/formato";
import { em } from "./panorama/textos";
import {
  acaoDosPortes,
  descricaoDoPorte,
  portesDosExtremos,
  textoDaCascata,
  textoDasRedes,
  textoDosPortes,
  tituloDaCascata,
  tituloDaDemografia,
  tituloDasRedes,
  tituloDosPortes,
} from "./demografia/textos";

export function Demografia() {
  const [filtros] = useFiltros();
  const resumo = useResumo(filtros.uf);
  const d = useDemografia(filtros);
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const [porteEscolhido, setPorteEscolhido] = useState<string | null>(null);
  const selecionar = useCallback((codigo: number) => setSelecionado(codigo), []);
  const fechar = useCallback(() => setSelecionado(null), []);

  // Edição anterior ao Censo de 2022: não há o que comparar (a API responde 404).
  const semCenso = d.erro instanceof ErroApi && d.erro.status === 404;
  if (semCenso || (d.dados && !d.resumo)) {
    return (
      <div className="aviso">
        <h2>Sem Censo Escolar para comparar até {filtros.ano}</h2>
        <p>
          A comparação das matrículas começa em 2022, o primeiro Censo com aulas presenciais, e precisa de pelo menos dois anos. Escolha a edição de 2023 ou a
          de 2025.
        </p>
      </div>
    );
  }
  const erro = d.erro ?? resumo.error;
  if (erro) {
    return (
      <div className="aviso" role="alert">
        <h2>Não foi possível carregar a análise</h2>
        <p>{erro.message}</p>
      </div>
    );
  }
  if (d.carregando || !resumo.data || !d.dados || !d.resumo) return <div className="carregando" aria-busy="true" />;

  const nome = resumo.data.recorte.nome;
  const r = d.resumo;
  const { ano_inicial: inicial, ano_final: final, ano_populacao_porte: anoPorte } = d.dados.parametros;
  const eja = r.degraus.find((g) => g.chave === "eja")!;
  const extremos = portesDosExtremos(r.portes);
  // Porte da lista: o escolhido no gráfico ou, de início, o de maior perda na rede pública.
  const piorPorte = [...r.portes].sort((a, b) => a.contribuicaoPublica - b.contribuicaoPublica)[0]?.porte ?? null;
  const porte = r.portes.find((p) => p.porte === (porteEscolhido ?? piorPorte)) ?? null;
  const quedas = d.dados.municipios
    .filter((m) => m.porte === porte?.porte && m.variacao_publica !== null && m.variacao_publica < 0)
    .sort((a, b) => a.variacao_publica! - b.variacao_publica!);
  const linhaSelecionada = selecionado !== null ? (d.linhas.find((l) => l.municipio === selecionado) ?? null) : null;

  return (
    <>
      <CabecalhoAnalise
        sobrelinha={`Demografia e escola ${em(nome)} · todas as redes · ${inicial} a ${final}`}
        titulo={tituloDaDemografia(nome, r)}
        lead={`Matrículas do Censo Escolar por etapa e por rede, de ${inicial} a ${final}. A série começa no primeiro ano com aulas presenciais: em 2021 a educação infantil ainda estava no fundo da queda da pandemia, e a volta pareceria tendência. A população entra só como porte do município, porque as estimativas do IBGE posteriores ao Censo ${anoPorte} foram recalibradas.`}
        numeros={[
          {
            valor: `${comSinal(eja.percentual, 0)}%`,
            descricao: (
              <>
                <b>matrículas na EJA</b> ({deltaAbreviado(eja.delta)}) desde {inicial}
              </>
            ),
          },
          {
            valor: `${comSinal(r.variacaoPrivada, 1)}%`,
            descricao: (
              <>
                <b>no ensino regular da rede privada</b>; na pública, {comSinal(r.variacaoPublica, 1)}%
              </>
            ),
          },
          {
            valor: comSinal(r.fim.escolas - r.inicio.escolas, 0),
            descricao: (
              <>
                <b>escolas em funcionamento</b>; os docentes {r.fim.docentes >= r.inicio.docentes ? "aumentaram" : "diminuíram"}{" "}
                {numero(Math.abs((100 * (r.fim.docentes - r.inicio.docentes)) / r.inicio.docentes), 1)}%
              </>
            ),
          },
        ]}
      />

      <section className="secao">
        <Insight
          ordem={1}
          id="demografia-1"
          tag="Matrículas por etapa"
          titulo={tituloDaCascata(r)}
          destaque={`${comSinal(r.variacaoRegular, 1)}%`}
          legendaDestaque={`no ensino regular (infantil, fundamental e médio) de ${inicial} a ${final}; com a EJA, ${comSinal(
            (100 * r.degraus.at(-1)!.ate) / r.degraus.reduce((s, g) => s + g.inicial, 0),
            1,
          )}%`}
          texto={<>{textoDaCascata(r)} A educação profissional fica fora da conta: o técnico integrado ao médio já está contado no ensino médio.</>}
          acao={
            r.degraus[0]!.delta > 0
              ? "A demanda que cresce é a da educação infantil: vagas de creche e pré-escola pedem planejamento antes da queda do total. Na EJA, menos matrículas não significa menos gente sem estudar."
              : "A queda atinge também a educação infantil: vale revisar a oferta de vagas e a busca ativa antes de reduzir turmas."
          }
          grafico={() => ({
            titulo: `Variação das matrículas por etapa, ${inicial} a ${final}`,
            sub: `Todas as redes. O zero é o total de ${inicial}; cada barra soma ou subtrai, e a última é o saldo.`,
            corpo: <Cascata degraus={r.degraus} anoInicial={inicial} anoFinal={final} />,
          })}
        />

        <Insight
          ordem={2}
          id="demografia-2"
          tag="Pública e privada"
          titulo={tituloDasRedes(r)}
          destaque={
            <>
              {comSinal(r.variacaoPublica, 1)}% <em>·</em> {comSinal(r.variacaoPrivada, 1)}%
            </>
          }
          legendaDestaque={`matrículas do ensino regular na rede pública e na privada, de ${inicial} a ${final}`}
          texto={textoDasRedes(nome, r, filtros.uf !== null)}
          acao="Onde a rede privada cresce, a perda da pública não se explica só por menos crianças. Entender o motivo da troca (vagas em tempo integral, oferta de creche, qualidade percebida) orienta melhor do que fechar turmas."
          grafico={(visivel) => ({
            titulo: `Matrículas do ensino regular, ${inicial} = 100`,
            sub: filtros.uf ? "Linhas cheias: o recorte. Tracejadas: o Brasil, para comparar." : "Rede pública e rede privada no Brasil.",
            corpo: <IndiceRedes serie={d.dados!.serie} brasil={filtros.uf ? d.dados!.brasil : undefined} desenhar={visivel} />,
          })}
        />

        {r.portes.length > 1 && (
          <Insight
            ordem={3}
            id="demografia-3"
            tag="Porte do município"
            titulo={tituloDosPortes(r.portes)}
            destaque={extremos ? `${comSinal(extremos.pequeno.saldo, 1)}%` : "—"}
            legendaDestaque={
              extremos
                ? `de matrículas no ensino regular nos municípios ${descricaoDoPorte(extremos.pequeno)}, onde a rede privada tem ${numero(extremos.pequeno.participacao_privada, 1)}% dos alunos`
                : ""
            }
            texto={
              <>
                {textoDosPortes(r.portes)} {filtros.uf ? "Clique num porte para ver os municípios com maior queda na rede pública." : ""}
              </>
            }
            acao={acaoDosPortes(r.portes)}
            grafico={() => ({
              titulo: `Variação do ensino regular por porte do município, ${inicial} a ${final}`,
              sub: `Contribuição de cada rede, em % do total do porte em ${inicial}. Porte pela população do Censo ${anoPorte}.`,
              corpo: (
                <>
                  <SaldoPorPorte
                    portes={r.portes}
                    anoInicial={inicial}
                    anoFinal={final}
                    selecionado={filtros.uf ? (porte?.porte ?? null) : null}
                    aoSelecionar={filtros.uf ? setPorteEscolhido : undefined}
                  />
                  {filtros.uf && porte && quedas.length > 0 && (
                    <>
                      <div className="lista-titulo">Maiores quedas na rede pública, municípios {descricaoDoPorte(porte)}</div>
                      <ListaMunicipios
                        itens={quedas.map((m) => ({
                          municipio: m.municipio,
                          municipio_nome: m.municipio_nome,
                          detalhe: `${comSinal(m.variacao_publica, 1)}%`,
                        }))}
                        aoSelecionar={selecionar}
                      />
                    </>
                  )}
                </>
              ),
            })}
          />
        )}
      </section>

      <PainelMunicipio municipio={linhaSelecionada} desigualdade={undefined} aoFechar={fechar} aoSelecionar={selecionar} />
    </>
  );
}
