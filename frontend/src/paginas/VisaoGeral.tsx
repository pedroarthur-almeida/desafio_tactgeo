/**
 * Visão geral: como está o IDEB do recorte. A posição entre as UFs, a variação desde a
 * edição anterior, o mapa dos municípios e a evolução comparada ao Brasil. Os outros temas
 * (aprendizagem, condições das escolas, alertas) têm abas próprias.
 */

import { useCallback, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router";

import { useContornos, useDesigualdade, useIdebOficial, useResumo, useTabela, useUfs } from "../api/consultas";
import { AvisoCobertura } from "../componentes/AvisoCobertura";
import { BoasVindas } from "../componentes/BoasVindas";
import { ComparacaoUfs } from "../componentes/graficos/ComparacaoUfs";
import { SerieIdeb } from "../componentes/graficos/SerieIdeb";
import { Insight } from "../componentes/Insight";
import { PainelMunicipio } from "../componentes/PainelMunicipio";
import { ETAPAS, REDES, useFiltros } from "../filtros";
import { comSinal, numero } from "../util/formato";
import { Abertura } from "./visao-geral/Abertura";
import { escolherManchete, montarFatos } from "./visao-geral/manchete";
import { comparadoAoBrasil, de, leituraDaEvolucao, leituraDasUfs, naEtapa, noMeio } from "./visao-geral/textos";

export function VisaoGeral() {
  const [filtros] = useFiltros();
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const tabela = useTabela(filtros);
  const oficial = useIdebOficial(filtros);
  const resumo = useResumo(filtros.uf, filtros.ano);
  const contornos = useContornos(filtros.uf);
  const { data: listaDeUfs = [] } = useUfs();
  // Só para a trajetória no painel do município: a página não espera por ela.
  const desigualdade = useDesigualdade(filtros);

  const linhas = useMemo(() => tabela.data?.municipios ?? [], [tabela.data]);
  const navegar = useNavigate();
  const { search } = useLocation();
  // Município sem IDEB nesta etapa e rede: abre a ficha, que mostra as outras etapas.
  const selecionar = useCallback(
    (codigo: number) => (linhas.some((l) => l.municipio === codigo) ? setSelecionado(codigo) : navegar({ pathname: `/municipio/${codigo}`, search })),
    [linhas, navegar, search],
  );
  const fechar = useCallback(() => setSelecionado(null), []);

  const erro = [tabela, oficial, resumo, contornos].find((c) => c.error)?.error;
  if (erro) {
    return (
      <div className="aviso" role="alert">
        <h2>Não foi possível carregar a visão geral</h2>
        <p>{erro.message}</p>
      </div>
    );
  }
  if (!tabela.data || !oficial.data || !resumo.data || !contornos.data) {
    return <div className="carregando" aria-busy="true" aria-label="Carregando a visão geral" />;
  }

  const nome = resumo.data.recorte.nome;
  const etapa = ETAPAS.find((e) => e.valor === filtros.etapa)!.rotulo.toLowerCase();
  const rede = REDES.find((r) => r.valor === filtros.rede)!.rotulo.toLowerCase();

  // Série oficial: do recorte (UF ou Brasil) e do Brasil, em todas as edições até a escolhida.
  const serieDe = (abrangencia: "UF" | "BRASIL", uf?: string) =>
    oficial.data
      .filter((l) => l.abrangencia === abrangencia && l.ideb !== null && (uf ? l.uf === uf : true))
      .map((l) => ({ ano: l.ano, ideb: l.ideb! }))
      .sort((a, b) => a.ano - b.ano);
  const serieBrasil = serieDe("BRASIL");
  const serieRecorte = filtros.uf ? serieDe("UF", filtros.uf) : serieBrasil;
  const valorEm = (serie: { ano: number; ideb: number }[], ano: number) => serie.find((p) => p.ano === ano)?.ideb ?? null;

  const ideb = valorEm(serieRecorte, filtros.ano);
  const anterior = valorEm(serieRecorte, filtros.ano - 2);
  const brasil = valorEm(serieBrasil, filtros.ano);
  const brasilAnterior = valorEm(serieBrasil, filtros.ano - 2);
  const arred = (v: number) => Math.round(v * 10) / 10;
  const variacao = ideb !== null && anterior !== null ? arred(ideb - anterior) : null;
  const variacaoBrasil = brasil !== null && brasilAnterior !== null ? arred(brasil - brasilAnterior) : null;

  const ufs = oficial.data.filter((l) => l.abrangencia === "UF" && l.ano === filtros.ano && l.ideb !== null).sort((a, b) => b.ideb! - a.ideb!);
  // Posição com empates: 1 + número de UFs com IDEB maior.
  const lugar = ideb !== null && ufs.some((u) => u.uf === filtros.uf) ? ufs.filter((u) => u.ideb! > ideb).length + 1 : 0;
  const empatadas = ufs.filter((u) => u.uf !== filtros.uf && u.ideb === ideb).map((u) => u.uf!);
  const comVariacao = linhas.filter((l) => l.variacao !== null);

  // Sem valor oficial: o INEP não publica a rede (a municipal por UF) ou não publicou nesta edição.
  const naoPublica = serieRecorte.length === 0;
  const manchete =
    ideb !== null
      ? escolherManchete(montarFatos({ nome, etapa, ano: filtros.ano, uf: filtros.uf, oficial: oficial.data }))
      : naoPublica
        ? `O INEP não publica o IDEB oficial da rede ${rede} ${filtros.uf ? "por estado" : `${naEtapa(etapa)} para o Brasil`}.`
        : `Sem IDEB oficial ${de(nome)} ${naEtapa(etapa)} na rede ${rede} em ${filtros.ano}.`;
  // O lead completa a manchete com o que ela não disse.
  const lead =
    ideb === null
      ? `O mapa e a parcela de municípios que subiram usam o IDEB de cada município: ${numero(linhas.length)} têm resultado nesta etapa e rede.`
      : [
          `IDEB ${numero(ideb, 1)} em ${filtros.ano}${variacao !== null && !manchete.includes(`desde ${filtros.ano - 2}`) ? ` (${comSinal(variacao)} desde ${filtros.ano - 2})` : ""}`,
          filtros.uf && brasil !== null ? `, ${comparadoAoBrasil(ideb, brasil)} (${numero(brasil, 1)})` : "",
          linhas.length
            ? `. O mapa mostra ${linhas.length === 1 ? "o único município" : `os ${numero(linhas.length)} municípios`} com IDEB nesta etapa e rede.`
            : ". Não há IDEB por município nesta etapa, rede e edição; o aviso abaixo do mapa explica por quê.",
        ].join("");

  // As 27 UFs na edição escolhida e na anterior, para o gráfico de comparação.
  const nomeDaUf = new Map(listaDeUfs.map((u) => [u.sigla, u.nome]));
  const comparadas = ufs.map((u) => ({
    sigla: u.uf!,
    nome: nomeDaUf.get(u.uf!) ?? u.uf!,
    ideb: u.ideb!,
    anterior: oficial.data.find((l) => l.abrangencia === "UF" && l.uf === u.uf && l.ano === filtros.ano - 2)?.ideb ?? null,
  }));
  const entreUfs =
    comparadas.length >= 2 && listaDeUfs.length
      ? leituraDasUfs(nome, filtros.uf, comparadas, brasil, filtros.ano - 2, manchete.includes(`desde ${filtros.ano - 2}`))
      : null;

  const evolucao = serieRecorte.length >= 2 ? leituraDaEvolucao(nome, serieRecorte, filtros.uf ? serieBrasil : null) : null;
  const linhaSelecionada = selecionado !== null ? (linhas.find((l) => l.municipio === selecionado) ?? null) : null;

  return (
    <>
      <BoasVindas />
      <Abertura
        sobrelinha={`Visão geral ${de(nome)} · ${etapa} · rede ${rede} · ${filtros.ano}`}
        manchete={manchete}
        lead={lead}
        ideb={ideb}
        posicao={filtros.uf && lugar > 0 ? { lugar, total: ufs.length, ufs, sigla: filtros.uf, empatadas } : null}
        brasil={brasil}
        variacao={variacao !== null ? { recorte: variacao, brasil: variacaoBrasil, anterior: filtros.ano - 2 } : null}
        subiram={comVariacao.length ? { quantos: comVariacao.filter((l) => l.variacao! > 0).length, total: comVariacao.length } : null}
        linhas={linhas}
        contornos={contornos.data}
        selecionado={selecionado}
        aoSelecionar={selecionar}
        semDado={`Sem IDEB da rede ${rede} ${naEtapa(etapa)} em ${filtros.ano}. Clique para abrir a ficha com as outras etapas.`}
      />

      <AvisoCobertura doRecorte={de(nome)} />

      {(evolucao || entreUfs) && (
        <section className="secao">
          <div className="secao-cabeca">
            <h2>
              Como {noMeio(nome)} chegou até aqui
              <span>
                {evolucao && entreUfs
                  ? `Duas leituras do IDEB oficial ${naEtapa(etapa)}: a evolução desde ${serieRecorte[0]!.ano}${filtros.uf ? ", comparada à do Brasil," : ""} e a posição entre as 27 UFs em ${filtros.ano - 2} e ${filtros.ano}.`
                  : evolucao
                    ? `A evolução do IDEB oficial ${naEtapa(etapa)} desde ${serieRecorte[0]!.ano}.`
                    : `A posição entre as 27 UFs no IDEB oficial ${naEtapa(etapa)}.`}
              </span>
            </h2>
          </div>
          {evolucao && (
            <Insight
              ordem={1}
              id="evolucao"
              tag="Evolução"
              titulo={evolucao.titulo}
              texto={evolucao.texto}
              grafico={() => ({
                titulo: `IDEB ${naEtapa(etapa)}, ${serieRecorte[0]!.ano} a ${serieRecorte.at(-1)!.ano}`,
                sub: filtros.uf
                  ? `IDEB oficial ${de(nome)} e do Brasil, ponderado pelo número de alunos.`
                  : "IDEB oficial do Brasil, ponderado pelo número de alunos.",
                corpo: (
                  <SerieIdeb
                    series={[
                      { rotulo: filtros.uf ?? "Brasil", destaque: true, valores: serieRecorte },
                      ...(filtros.uf ? [{ rotulo: "Brasil", destaque: false, valores: serieBrasil }] : []),
                    ]}
                  />
                ),
              })}
            />
          )}
          {entreUfs && (
            <Insight
              ordem={evolucao ? 2 : 1}
              id="entre-as-ufs"
              tag="Entre as UFs"
              titulo={entreUfs.titulo}
              texto={entreUfs.texto}
              grafico={() => ({
                titulo: `IDEB das UFs ${naEtapa(etapa)}, ${filtros.ano - 2} e ${filtros.ano}`,
                sub: `Círculo vazio: ${filtros.ano - 2}; cheio: ${filtros.ano}. Rede ${ufs[0]?.rede === "ESTADUAL" && filtros.rede === "PUBLICA" ? "estadual (o INEP não publica a pública por UF nesta etapa)" : rede}.`,
                corpo: <ComparacaoUfs ufs={comparadas} destaque={filtros.uf} brasil={brasil} anoAnterior={filtros.ano - 2} />,
              })}
            />
          )}
        </section>
      )}

      <PainelMunicipio municipio={linhaSelecionada} desigualdade={desigualdade.data} aoFechar={fechar} aoSelecionar={selecionar} />
    </>
  );
}
