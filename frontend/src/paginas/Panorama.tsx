/**
 * Panorama: a conclusão principal do recorte, o mapa e três padrões que a média do
 * estado (ou do país) esconde. Todos os textos são montados a partir dos dados.
 */

import { useCallback, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router";

import { useContornos, useDesigualdade, useIdebOficial, useResumo, useTabela } from "../api/consultas";
import { concentracao, relacaoRendaIdeb } from "../componentes/graficos/calculos";
import { Concentracao } from "../componentes/graficos/Concentracao";
import { Distribuicao } from "../componentes/graficos/Distribuicao";
import { RendaIdeb } from "../componentes/graficos/RendaIdeb";
import { AvisoCobertura } from "../componentes/AvisoCobertura";
import { Insight } from "../componentes/Insight";
import { ListaMunicipios } from "../componentes/ListaMunicipios";
import { PainelMunicipio } from "../componentes/PainelMunicipio";
import { ETAPAS, REDES, useFiltros } from "../filtros";
import { MINIMO_MUNICIPIOS } from "../hooks/useCobertura";
import { comSinal, lista, numero } from "../util/formato";
import { Abertura } from "./panorama/Abertura";
import {
  acaoDaDesigualdade,
  escolherManchete,
  fraseDaDesigualdade,
  leituraDaDesigualdade,
  legendaDaDesigualdade,
  montarFatos,
  tituloDaDesigualdade,
} from "./panorama/manchete";
import { comparadoAoBrasil, de, leituraDaRenda, naEtapa } from "./panorama/textos";

function Carregando() {
  return <div className="carregando" aria-busy="true" aria-label="Carregando o panorama" />;
}

export function Panorama() {
  const [filtros] = useFiltros();
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const tabela = useTabela(filtros);
  const desigualdade = useDesigualdade(filtros);
  const oficial = useIdebOficial(filtros);
  const resumo = useResumo(filtros.uf, filtros.ano);
  const resumoBrasil = useResumo(null, filtros.ano);
  const contornos = useContornos(filtros.uf);

  const linhas = useMemo(() => tabela.data?.municipios ?? [], [tabela.data]);
  const internet = useMemo(() => concentracao(linhas), [linhas]);
  const renda = useMemo(() => relacaoRendaIdeb(linhas), [linhas]);
  const navegar = useNavigate();
  const { search } = useLocation();
  // Município sem IDEB nesta etapa e rede: abre a ficha, que mostra as outras etapas.
  const selecionar = useCallback(
    (codigo: number) => (linhas.some((l) => l.municipio === codigo) ? setSelecionado(codigo) : navegar({ pathname: `/municipio/${codigo}`, search })),
    [linhas, navegar, search],
  );
  const fechar = useCallback(() => setSelecionado(null), []);

  const erro = [tabela, desigualdade, oficial, resumo, contornos].find((c) => c.error)?.error;
  if (erro) {
    return (
      <div className="aviso" role="alert">
        <h2>Não foi possível carregar o panorama</h2>
        <p>{erro.message}</p>
      </div>
    );
  }
  if (!tabela.data || !desigualdade.data || !oficial.data || !resumo.data || !resumoBrasil.data || !contornos.data) {
    return <Carregando />;
  }

  const nome = resumo.data.recorte.nome;
  const etapa = ETAPAS.find((e) => e.valor === filtros.etapa)!.rotulo.toLowerCase();
  const rede = REDES.find((r) => r.valor === filtros.rede)!.rotulo.toLowerCase();

  // IDEB oficial: recorte e Brasil na edição escolhida e na anterior; posição entre as UFs.
  const oficialDe = (abrangencia: string, ano: number, uf?: string | null) =>
    oficial.data.find((l) => l.abrangencia === abrangencia && l.ano === ano && (uf ? l.uf === uf : true))?.ideb ?? null;
  const ideb = filtros.uf ? oficialDe("UF", filtros.ano, filtros.uf) : oficialDe("BRASIL", filtros.ano);
  const anterior = filtros.uf ? oficialDe("UF", filtros.ano - 2, filtros.uf) : oficialDe("BRASIL", filtros.ano - 2);
  const brasil = oficialDe("BRASIL", filtros.ano);
  const variacao = ideb !== null && anterior !== null ? Math.round((ideb - anterior) * 10) / 10 : null;
  const ufs = oficial.data.filter((l) => l.abrangencia === "UF" && l.ano === filtros.ano && l.ideb !== null).sort((a, b) => b.ideb! - a.ideb!);
  // Posição com empates: 1 + número de UFs com IDEB maior.
  const lugar = ideb !== null && ufs.some((u) => u.uf === filtros.uf) ? ufs.filter((u) => u.ideb! > ideb).length + 1 : 0;
  const empatadas = ufs.filter((u) => u.uf !== filtros.uf && u.ideb === ideb).map((u) => u.uf!);

  // Distância entre os 10% melhores e os 10% piores municípios. Só edições com municípios
  // suficientes: com poucos, "os 10% melhores" é um ou dois municípios.
  const suficiente = linhas.length >= MINIMO_MUNICIPIOS;
  const faixas = desigualdade.data.recorte.filter((f) => f.ano <= filtros.ano && f.n >= MINIMO_MUNICIPIOS);
  const primeiraFaixa = faixas[0];
  const faixaAtual = faixas[faixas.length - 1];
  const brasilFaixas = desigualdade.data.brasil.filter((f) => f.ano <= filtros.ano);
  const comDistancia = suficiente && primeiraFaixa !== undefined && faixaAtual !== undefined && faixaAtual.ano === filtros.ano && primeiraFaixa !== faixaAtual;
  // Desigualdade lida em pontos e em proporção da mediana (ver panorama/manchete.ts).
  const leitura = comDistancia ? leituraDaDesigualdade(primeiraFaixa, faixaAtual) : null;
  // Brasil no mesmo período do recorte (o ensino médio por município começa em 2017).
  const brasilInicio = comDistancia ? brasilFaixas.find((f) => f.ano === primeiraFaixa.ano) : undefined;
  const brasilFim = brasilFaixas.find((f) => f.ano === filtros.ano);
  const leituraBrasil = brasilInicio && brasilFim && brasilInicio !== brasilFim ? leituraDaDesigualdade(brasilInicio, brasilFim) : null;

  const semInternet = resumo.data.censo.alunos_publica_sem_internet;
  const percentualBrasil = resumoBrasil.data.censo.alunos_publica_sem_internet.percentual;
  const linhaSelecionada = selecionado !== null ? (linhas.find((l) => l.municipio === selecionado) ?? null) : null;
  const percentualMetade = internet.metade && linhas.length ? Math.round((internet.metade / linhas.length) * 100) : null;
  const r = renda.modelo?.r ?? 0;
  // Só as análises que têm dados nesta edição; a numeração segue a ordem das que aparecem.
  const analises = [
    { id: "insight-1", tem: leitura !== null, titulo: "Desigualdade", sub: "Como a distância entre os municípios mudou" },
    { id: "insight-2", tem: internet.metade > 0, titulo: "Internet na escola", sub: "Onde estão os alunos sem conexão" },
    { id: "insight-3", tem: renda.modelo !== null, titulo: "Renda e escola", sub: "O quanto a riqueza explica o IDEB" },
  ].filter((a) => a.tem);
  const ordemDe = (id: string) => analises.findIndex((a) => a.id === id) + 1;

  const textoDaManchete = escolherManchete(
    montarFatos({
      nome,
      etapa,
      ano: filtros.ano,
      uf: filtros.uf,
      oficial: oficial.data,
      faixas: comDistancia ? faixas : [],
      internet: semInternet.percentual !== null && percentualBrasil !== null ? { recorte: semInternet.percentual, brasil: percentualBrasil } : null,
    }),
  );
  const lead = [
    ideb !== null &&
      `${filtros.uf ? "O estado" : "O país"} chegou a ${numero(ideb, 1)} em ${filtros.ano}${variacao !== null && !textoDaManchete.includes(`desde ${filtros.ano - 2}`) ? ` (${comSinal(variacao)} desde ${filtros.ano - 2})` : ""}${
        filtros.uf && brasil !== null ? `, ${comparadoAoBrasil(ideb, brasil)} (${numero(brasil, 1)})` : ""
      }.`,
    leitura && !textoDaManchete.includes("distância") && fraseDaDesigualdade(leitura),
    semInternet.percentual !== null
      ? `${numero(semInternet.percentual)}% dos alunos da rede pública estudam em escolas sem internet para os alunos${
          semInternet.percentual_sem_conexao != null
            ? `, embora só ${numero(semInternet.percentual_sem_conexao, 1)}% estejam em escolas sem conexão nenhuma`
            : ""
        }.`
      : "Os dados de escola (internet e matrículas) começam no Censo Escolar de 2021.",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <Abertura
        sobrelinha={`Panorama ${de(nome)} · ${etapa} · rede ${rede} · ${filtros.ano}`}
        manchete={textoDaManchete}
        lead={lead}
        ideb={ideb}
        posicao={filtros.uf && lugar > 0 ? { lugar, total: ufs.length, ufs, sigla: filtros.uf, empatadas } : null}
        brasil={brasil}
        semInternet={
          semInternet.percentual !== null
            ? { alunos: semInternet.sem_internet, percentual: semInternet.percentual, percentualBrasil: filtros.uf ? percentualBrasil : null }
            : null
        }
        distancia={comDistancia ? { atual: faixaAtual.amplitude, inicial: primeiraFaixa.amplitude, anoInicial: primeiraFaixa.ano } : null}
        linhas={linhas}
        contornos={contornos.data}
        selecionado={selecionado}
        aoSelecionar={selecionar}
        semDado={`Sem IDEB da rede ${rede} ${naEtapa(etapa)} em ${filtros.ano}. Clique para abrir a ficha com as outras etapas.`}
      />

      <AvisoCobertura doRecorte={de(nome)} />

      {suficiente && analises.length > 0 && (
        <section className="secao" aria-labelledby="titulo-secao">
          <div className="secao-cabeca">
            <h2 id="titulo-secao">
              O que a média{ideb !== null ? ` de ${numero(ideb, 1)}` : ""} esconde
              <span>
                {["Um padrão", "Dois padrões", "Três padrões"][analises.length - 1]} nos {numero(linhas.length)} municípios {de(nome)} que o número{" "}
                {filtros.uf ? "do estado" : "do país"} não mostra. Clique num ponto dos gráficos para abrir o município.
              </span>
            </h2>
            <ol className="indice">
              {analises.map((a, i) => (
                <li key={a.id}>
                  <a href={`#${a.id}`}>
                    <span className="nr">{String(i + 1).padStart(2, "0")}</span>
                    <b>{a.titulo}</b>
                    <span>{a.sub}</span>
                  </a>
                </li>
              ))}
            </ol>
          </div>

          {leitura && (
            <Insight
              ordem={ordemDe("insight-1")}
              id="insight-1"
              tag="Desigualdade"
              titulo={tituloDaDesigualdade(leitura)}
              destaque={
                <>
                  {numero(leitura.inicial.amplitude, 1)} <em>→</em> {numero(leitura.final.amplitude, 1)}
                </>
              }
              legendaDestaque={legendaDaDesigualdade(leitura)}
              texto={
                filtros.uf && leituraBrasil ? (
                  <>
                    No Brasil, no mesmo período, a distância foi de {numero(leituraBrasil.inicial.amplitude, 1)} para {numero(leituraBrasil.final.amplitude, 1)}{" "}
                    ponto ({numero(leituraBrasil.proporcao[0] * 100)}% e {numero(leituraBrasil.proporcao[1] * 100)}% da mediana).{" "}
                    {Math.abs(leitura.proporcao[1] - leituraBrasil.proporcao[1]) < 0.02
                      ? `Em proporção, ${nome} está tão desigual quanto o país.`
                      : leitura.proporcao[1] < leituraBrasil.proporcao[1]
                        ? `Em proporção, ${nome} é menos desigual que o país.`
                        : `Em proporção, ${nome} é mais desigual que o país.`}
                  </>
                ) : (
                  <>
                    No mesmo período, o município mediano foi de {numero(leitura.inicial.mediana, 1)} para {numero(leitura.final.mediana, 1)}. A distância em
                    pontos tende a crescer quando todos sobem; por isso a comparação em proporção da mediana.
                  </>
                )
              }
              acao={acaoDaDesigualdade(leitura)}
              grafico={() => ({
                titulo: "IDEB de cada município, por edição",
                sub: desigualdade.data.municipios.length
                  ? "Cada ponto é um município. A faixa vai dos 10% piores aos 10% melhores."
                  : "A faixa vai dos 10% piores aos 10% melhores municípios do país.",
                corpo: <Distribuicao dados={{ ...desigualdade.data, recorte: faixas }} aoSelecionar={selecionar} />,
              })}
            />
          )}

          {internet.metade > 0 && (
            <Insight
              ordem={ordemDe("insight-2")}
              id="insight-2"
              tag="Internet na escola"
              titulo={`Conectar as escolas de ${numero(internet.metade)} municípios alcança metade dos alunos sem internet`}
              destaque={
                <>
                  {percentualMetade}% <em>→</em> 50%
                </>
              }
              legendaDestaque={`dos municípios ${de(nome)} reúnem metade dos alunos em escolas sem internet para os alunos`}
              texto={
                <>
                  Os maiores números estão em{" "}
                  {lista(
                    internet.ordenadas
                      .slice(0, 3)
                      .map((l) => `${l.municipio_nome} (${l.alunos ? numero((100 * l.alunos_sem_internet!) / l.alunos) : "—"}% dos alunos)`),
                  )}
                  .{" "}
                  {Math.abs(internet.metade - internet.metadeDosAlunos) <= Math.max(3, internet.metadeDosAlunos * 0.2)
                    ? `A concentração é quase a mesma de todos os alunos (${numero(internet.metadeDosAlunos)} municípios somam metade deles): a falta de internet não é só um problema das redes pequenas.`
                    : internet.metade > internet.metadeDosAlunos
                      ? `Todos os alunos estão mais concentrados (${numero(internet.metadeDosAlunos)} municípios somam metade): a falta de internet pesa mais nas redes menores.`
                      : `Todos os alunos estão menos concentrados (${numero(internet.metadeDosAlunos)} municípios somam metade): a falta de internet pesa mais nas redes grandes.`}
                </>
              }
              acao={
                internet.maiorProporcao?.alunos
                  ? `Começar por esses municípios alcança mais alunos por município atendido. Entre eles, ${internet.maiorProporcao.municipio_nome} tem a maior proporção sem internet: ${numero((100 * internet.maiorProporcao.alunos_sem_internet!) / internet.maiorProporcao.alunos)}% dos alunos.`
                  : "Começar a conexão das escolas por esses municípios alcança o maior número de alunos por município atendido."
              }
              grafico={(visivel) => ({
                titulo: "Alunos em escolas sem internet para os alunos, acumulados",
                sub: "Municípios ordenados do que tem mais desses alunos para o que tem menos. Censo Escolar, variável IN_INTERNET_ALUNOS.",
                corpo: (
                  <>
                    <Concentracao dados={internet} desenhar={visivel} aoSelecionar={selecionar} />
                    <ListaMunicipios
                      itens={internet.ordenadas.slice(0, internet.metade).map((l) => ({
                        municipio: l.municipio,
                        municipio_nome: l.municipio_nome,
                        detalhe: `${numero((l.alunos_sem_internet ?? 0) / 1000, 1)} mil`,
                      }))}
                      aoSelecionar={selecionar}
                    />
                  </>
                ),
              })}
            />
          )}

          {renda.modelo && (
            <Insight
              ordem={ordemDe("insight-3")}
              id="insight-3"
              tag="Renda e escola"
              titulo={leituraDaRenda(nome, r)}
              destaque={<>r = {numero(r, 2)}</>}
              legendaDestaque={`correlação entre PIB per capita e IDEB nos municípios ${de(nome)} (zero significa nenhuma relação)`}
              texto={
                renda.ricosAbaixo[0] && renda.pobresAcima[0] ? (
                  <>
                    <b>{renda.ricosAbaixo[0].municipio_nome}</b>, com PIB per capita de R$ {numero(renda.ricosAbaixo[0].pib_per_capita! / 1000)} mil, tem IDEB{" "}
                    {numero(renda.ricosAbaixo[0].ideb, 1)}; <b>{renda.pobresAcima[0].municipio_nome}</b>, com R${" "}
                    {numero(renda.pobresAcima[0].pib_per_capita! / 1000, 1)} mil, tem {numero(renda.pobresAcima[0].ideb, 1)}. As diferenças vêm de outros
                    fatores, que a aba Diagnóstico investiga.
                  </>
                ) : (
                  <>A riqueza do município explica pouco das diferenças de IDEB.</>
                )
              }
              acao="Renda baixa não explica IDEB baixo. A comparação útil é com municípios parecidos que vão melhor, disponível no painel de cada município."
              grafico={() => ({
                titulo: "PIB per capita × IDEB, por município",
                sub: `PIB per capita de ${tabela.data.parametros.ano_pib_per_capita ?? "—"} em escala logarítmica; IDEB de ${filtros.ano}. Associação, não causa.`,
                corpo: <RendaIdeb dados={renda} aoSelecionar={selecionar} />,
              })}
            />
          )}
        </section>
      )}

      <PainelMunicipio municipio={linhaSelecionada} desigualdade={desigualdade.data} aoFechar={fechar} aoSelecionar={selecionar} />
    </>
  );
}
