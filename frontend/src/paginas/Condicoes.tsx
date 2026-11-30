/**
 * Condições: o contexto em que as escolas funcionam. Internet para os alunos (Censo
 * Escolar), riqueza do município (PIB per capita, IBGE) e matrículas por etapa. Internet e
 * renda seguem os filtros de etapa e rede; as matrículas somam todas as etapas e redes.
 */

import { useCallback, useMemo, useState } from "react";

import { ErroApi } from "../api/cliente";
import { useResumo, useTabela } from "../api/consultas";
import { AvisoCobertura } from "../componentes/AvisoCobertura";
import { CabecalhoAnalise } from "../componentes/CabecalhoAnalise";
import { BarrasMunicipios } from "../componentes/graficos/BarrasMunicipios";
import { concentracao, relacaoRendaIdeb } from "../componentes/graficos/calculos";
import { RendaIdeb } from "../componentes/graficos/RendaIdeb";
import { VariacaoEtapas } from "../componentes/graficos/VariacaoEtapas";
import { Insight } from "../componentes/Insight";
import { PainelMunicipio } from "../componentes/PainelMunicipio";
import { ETAPAS, REDES, useFiltros } from "../filtros";
import { MINIMO_MUNICIPIOS } from "../hooks/useCobertura";
import { useMatriculasDoRecorte } from "../hooks/useMatriculasDoRecorte";
import { comSinal, lista, numero } from "../util/formato";
import { textoDaCascata, textoDasRedes, tituloDaCascata } from "./condicoes/textos";
import { de, em, leituraDaRenda, naEtapa } from "./visao-geral/textos";

const BARRAS = 10;
const maiuscula = (texto: string) => texto.replace(/^./, (c) => c.toUpperCase());
/** 1,6 mi; 757 mil; 54,6 mil; 812. Uma casa só abaixo de 100 mil, onde ela muda a leitura. */
const milhares = (v: number) => (v >= 1e6 ? `${numero(v / 1e6, 1)} mi` : v >= 1000 ? `${numero(v / 1000, v >= 100_000 ? 0 : 1)} mil` : numero(v));

export function Condicoes() {
  const [filtros] = useFiltros();
  const resumo = useResumo(filtros.uf, filtros.ano);
  const resumoBrasil = useResumo(null, filtros.ano);
  const tabela = useTabela(filtros);
  const matriculas = useMatriculasDoRecorte(filtros);
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const selecionar = useCallback((codigo: number) => setSelecionado(codigo), []);
  const fechar = useCallback(() => setSelecionado(null), []);

  const linhas = useMemo(() => tabela.data?.municipios ?? [], [tabela.data]);
  const internet = useMemo(() => concentracao(linhas), [linhas]);
  const renda = useMemo(() => relacaoRendaIdeb(linhas), [linhas]);

  // Antes de 2022 não há dois Censos para comparar as matrículas (a API responde 404).
  const semMatriculas = matriculas.erro instanceof ErroApi && matriculas.erro.status === 404;
  const erro = resumo.error ?? resumoBrasil.error ?? tabela.error ?? (semMatriculas ? null : matriculas.erro);
  if (erro) {
    return (
      <div className="aviso" role="alert">
        <h2>Não foi possível carregar as condições</h2>
        <p>{erro.message}</p>
      </div>
    );
  }
  if (!resumo.data || !resumoBrasil.data || !tabela.data || (matriculas.carregando && !semMatriculas)) {
    return <div className="carregando" aria-busy="true" aria-label="Carregando as condições" />;
  }

  const nome = resumo.data.recorte.nome;
  const etapa = ETAPAS.find((e) => e.valor === filtros.etapa)!.rotulo.toLowerCase();
  const rede = REDES.find((r) => r.valor === filtros.rede)!.rotulo.toLowerCase();
  const semInternet = resumo.data.censo.alunos_publica_sem_internet;
  const percentualBrasil = resumoBrasil.data.censo.alunos_publica_sem_internet.percentual;
  const anoCenso = resumo.data.censo.ano;
  const r = matriculas.resumo;
  const linhaSelecionada = selecionado !== null ? (linhas.find((l) => l.municipio === selecionado) ?? null) : null;
  const proporcao = (l: { alunos: number | null; alunos_sem_internet: number | null }) => (l.alunos ? (100 * (l.alunos_sem_internet ?? 0)) / l.alunos : 0);

  // Análises que aparecem neste recorte, para o cabeçalho da seção e a numeração.
  const temInternet = linhas.length >= MINIMO_MUNICIPIOS && internet.metade > 0;
  const temRenda = linhas.length >= MINIMO_MUNICIPIOS && renda.modelo !== null;
  const analises = [
    ...(temInternet ? ["onde estão os alunos em escolas sem internet"] : []),
    ...(temRenda ? ["quanto a riqueza do município acompanha o IDEB"] : []),
    ...(r ? [`como as matrículas mudaram desde ${r.inicio.ano}`] : []),
  ];
  const ordemDe = (qual: "internet" | "renda" | "matriculas") =>
    1 + (qual === "internet" ? 0 : Number(temInternet)) + (qual === "matriculas" ? Number(temRenda) : 0);

  const numeros = [
    ...(semInternet.percentual !== null
      ? [
          {
            valor: milhares(semInternet.sem_internet),
            descricao: (
              <>
                <b>alunos da rede pública em escolas sem internet para os alunos</b>, em {anoCenso}
              </>
            ),
          },
        ]
      : []),
    ...(r
      ? [
          {
            valor: `${comSinal(r.variacaoRegular, 1)}%`,
            descricao: (
              <>
                <b>matrículas no ensino regular</b> de {r.inicio.ano} a {r.fim.ano}, todas as redes
              </>
            ),
          },
          {
            valor: `${numero(r.participacaoPrivada[1], 1)}%`,
            descricao: (
              <>
                <b>dos alunos do ensino regular na rede privada</b>; eram {numero(r.participacaoPrivada[0], 1)}% em {r.inicio.ano}
              </>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <CabecalhoAnalise
        sobrelinha={`Condições ${em(nome)} · ${etapa} · rede ${rede} · ${filtros.ano}${!anoCenso ? " · sem Censo Escolar" : anoCenso !== filtros.ano ? ` · Censo Escolar ${anoCenso}` : ""}`}
        titulo={
          semInternet.percentual !== null
            ? `${maiuscula(em(nome))}, ${numero(semInternet.percentual)}% dos alunos da rede pública estudam em escolas sem internet para os alunos.`
            : `Condições das escolas ${de(nome)}.`
        }
        lead={
          semInternet.percentual !== null
            ? `${percentualBrasil !== null && filtros.uf ? `No Brasil, são ${numero(percentualBrasil)}%. ` : ""}Em escolas sem conexão nenhuma, ${numero(semInternet.percentual_sem_conexao ?? 0, 1)}%: a maioria tem internet, mas não para uso dos alunos. Esta aba reúne o contexto das escolas: internet, riqueza do município e matrículas.`
            : "O Censo Escolar carregado começa em 2021: internet e matrículas aparecem a partir da edição de 2021 do IDEB."
        }
        numeros={numeros}
      />

      <AvisoCobertura doRecorte={de(nome)} />

      <section className="secao">
        {analises.length > 0 && (
          <div className="secao-cabeca">
            <h2>
              O contexto das escolas
              <span>
                {analises
                  .join(", ")
                  .replace(/, ([^,]*)$/, " e $1")
                  .replace(/^./, (c) => c.toUpperCase())}
                {temInternet && temRenda
                  ? ". Clique numa barra ou num ponto para abrir o município."
                  : temInternet
                    ? ". Clique numa barra para abrir o município."
                    : temRenda
                      ? ". Clique num ponto para abrir o município."
                      : "."}
              </span>
            </h2>
          </div>
        )}
        {/* Concentração e correlação são análises entre municípios: precisam de pelo menos 10. */}
        {temInternet && (
          <Insight
            ordem={1}
            id="internet"
            tag="Internet"
            titulo={`${numero(internet.metade)} dos ${numero(linhas.length)} municípios reúnem metade dos alunos da rede ${rede} em escolas sem internet`}
            texto={
              <>
                {internet.ordenadas[0] && (
                  <>
                    O maior número está em {internet.ordenadas[0].municipio_nome}: {milhares(internet.ordenadas[0].alunos_sem_internet!)} alunos,{" "}
                    {numero(proporcao(internet.ordenadas[0]))}% da rede.{" "}
                  </>
                )}
                {internet.maiorProporcao && internet.maiorProporcao !== internet.ordenadas[0] && (
                  <>
                    Entre esses municípios, a maior proporção é a de {internet.maiorProporcao.municipio_nome}, com {numero(proporcao(internet.maiorProporcao))}%
                    dos alunos sem internet.
                  </>
                )}
              </>
            }
            acao={(() => {
              const primeiros = internet.ordenadas.slice(0, 3);
              const soma = primeiros.reduce((s, l) => s + (l.alunos_sem_internet ?? 0), 0);
              return `Conectar as escolas de ${lista(primeiros.map((l) => l.municipio_nome))} alcança ${milhares(soma)} alunos, ${numero((100 * soma) / internet.total)}% dos que estão sem internet ${em(nome)}.`;
            })()}
            grafico={() => ({
              titulo: `Municípios com mais alunos em escolas sem internet para os alunos, ${anoCenso}`,
              sub: `Rede ${rede}: os ${Math.min(BARRAS, internet.ordenadas.length)} maiores e, ao lado, a proporção dos alunos do município. Censo Escolar, variável IN_INTERNET_ALUNOS.`,
              corpo: (
                <BarrasMunicipios
                  itens={internet.ordenadas.slice(0, BARRAS).map((l) => ({
                    municipio: l.municipio,
                    nome: l.municipio_nome,
                    valor: l.alunos_sem_internet!,
                    detalhe: `${numero(proporcao(l))}% da rede`,
                  }))}
                  formatar={milhares}
                  aoSelecionar={selecionar}
                />
              ),
            })}
          />
        )}

        {temRenda && renda.modelo && (
          <Insight
            ordem={ordemDe("renda")}
            id="renda"
            tag="Renda"
            titulo={leituraDaRenda(nome, renda.modelo.r)}
            texto={
              renda.ricosAbaixo[0] && renda.pobresAcima[0] ? (
                <>
                  <b>{renda.ricosAbaixo[0].municipio_nome}</b>, com PIB per capita de R$ {numero(renda.ricosAbaixo[0].pib_per_capita! / 1000)} mil, tem IDEB{" "}
                  {numero(renda.ricosAbaixo[0].ideb, 1)}; <b>{renda.pobresAcima[0].municipio_nome}</b>, com R${" "}
                  {numero(renda.pobresAcima[0].pib_per_capita! / 1000, 1)} mil, tem {numero(renda.pobresAcima[0].ideb, 1)}. A correlação é de{" "}
                  {numero(renda.modelo.r, 2)} (zero é nenhuma relação; um, relação perfeita).
                </>
              ) : (
                <>A correlação entre PIB per capita e IDEB é de {numero(renda.modelo.r, 2)}.</>
              )
            }
            acao={
              renda.ricosAbaixo[0]
                ? `Renda alta não garante IDEB alto: ${renda.ricosAbaixo[0].municipio_nome} está entre os mais ricos e abaixo do que municípios de mesma riqueza costumam ter. No painel dele, os municípios parecidos que vão melhor mostram com quem aprender.`
                : undefined
            }
            grafico={() => ({
              titulo: `PIB per capita × IDEB ${naEtapa(etapa)}, rede ${rede}`,
              sub: `PIB per capita de ${tabela.data.parametros.ano_pib_per_capita ?? "ano sem dado"} em escala logarítmica; IDEB de ${filtros.ano}. Associação, não causa.`,
              corpo: <RendaIdeb dados={renda} aoSelecionar={selecionar} />,
            })}
          />
        )}

        {r ? (
          <Insight
            ordem={ordemDe("matriculas")}
            id="matriculas"
            tag="Matrículas"
            titulo={tituloDaCascata(r)}
            texto={
              <>
                {textoDaCascata(r)} {textoDasRedes(nome, r, filtros.uf !== null)}
              </>
            }
            grafico={() => ({
              titulo: `Variação das matrículas por etapa, ${r.inicio.ano} a ${r.fim.ano}`,
              sub: "Todas as redes; não depende dos filtros de etapa e rede. A série começa em 2022, o primeiro Censo com aulas presenciais.",
              corpo: (
                <VariacaoEtapas
                  itens={r.degraus.map((g) => ({ rotulo: maiuscula(g.rotulo.replace(/^(a|o) /, "")), percentual: g.percentual ?? 0, delta: g.delta }))}
                />
              ),
            })}
          />
        ) : (
          semMatriculas && (
            <div className="nota-secao" id="matriculas">
              <b>Matrículas.</b> A comparação começa em 2022, o primeiro Censo com aulas presenciais, e precisa de dois anos: escolha a edição de 2023 ou a de
              2025.
            </div>
          )
        )}
      </section>

      <PainelMunicipio municipio={linhaSelecionada} desigualdade={undefined} aoFechar={fechar} aoSelecionar={selecionar} />
    </>
  );
}
