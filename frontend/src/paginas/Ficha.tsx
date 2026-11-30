/**
 * Ficha do município: como ele está diante da UF e do Brasil, como chegou até aqui, com
 * quem pode aprender, que alertas tem e como está a escola (matrículas e internet).
 */

import { useEffect, useRef } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router";

import { useParesDoMunicipio, useResumoDoMunicipio } from "../api/consultas";
import { CabecalhoAnalise } from "../componentes/CabecalhoAnalise";
import { BarrasPorAno } from "../componentes/graficos/BarrasPorAno";
import { ComparacaoPares } from "../componentes/graficos/ComparacaoPares";
import { EvolucaoIdeb } from "../componentes/graficos/EvolucaoIdeb";
import { ETAPAS, REDES, useFiltros } from "../filtros";
import { evolucao, posicaoNaUf, useFichaMunicipio } from "../hooks/useFichaMunicipio";
import { ALERTAS } from "../hooks/useOndeAgir";
import { comSinal, numero, percentualComSinal } from "../util/formato";
import { em, naEtapa } from "./visao-geral/textos";
import {
  anosAtipicos,
  leituraDaInternet,
  notaDaSerieDoMunicipio,
  semDadoParaOAlerta,
  semIdebNoMunicipio,
  textoDaPosicao,
  tituloDaFicha,
  valorDoAlerta,
} from "./ficha/textos";

const ANO_BASE_MATRICULAS = 2022;
/** Abaixo disso, posição e esperado na UF dizem pouco (mesmo limite da API). */
const MINIMO_NA_UF = 10;

export function Ficha() {
  const { codigo: parametro } = useParams();
  const codigo = Number(parametro);
  const [filtros, mudar] = useFiltros();
  const { search } = useLocation();
  const navegar = useNavigate();
  const d = useFichaMunicipio(codigo, filtros);
  const pares = useParesDoMunicipio(Number.isInteger(codigo) ? codigo : null, filtros);
  // População, PIB e Censo do ano da edição escolhida, como no resto do painel.
  const doAno = useResumoDoMunicipio(Number.isInteger(codigo) ? codigo : null, filtros.ano);

  // O filtro de território acompanha a UF do município. Ao abrir a ficha, ele passa a mostrar
  // essa UF (sem criar entrada no histórico, para o "Voltar" levar à página de antes). Depois,
  // trocar o território leva à Visão geral da UF escolhida: a ficha é de um município só.
  const [, setBusca] = useSearchParams();
  const ufDoMunicipio = d.ficha?.municipio.uf ?? null;
  const sincronizada = useRef<number | null>(null);
  useEffect(() => {
    if (!ufDoMunicipio) return;
    if (sincronizada.current !== codigo) {
      sincronizada.current = codigo;
      if (filtros.uf !== ufDoMunicipio)
        setBusca(
          (atual) => {
            const proxima = new URLSearchParams(atual);
            proxima.set("uf", ufDoMunicipio);
            return proxima;
          },
          { replace: true },
        );
      return;
    }
    if (filtros.uf !== ufDoMunicipio) navegar({ pathname: "/", search });
  }, [codigo, ufDoMunicipio, filtros.uf, search, setBusca, navegar]);

  if (d.erro) {
    return (
      <div className="aviso" role="alert">
        <h2>Município não encontrado</h2>
        <p>{d.erro.message}</p>
        <Link to={{ pathname: "/explorar", search }} style={{ color: "var(--alvor-texto)", fontWeight: 600 }}>
          Procurar na aba Explorar
        </Link>
      </div>
    );
  }
  if (d.carregandoFicha || !d.ficha) return <div className="carregando" aria-busy="true" />;

  const f = d.ficha;
  const nome = f.municipio.nome;
  const etapa = ETAPAS.find((e) => e.valor === filtros.etapa)!;
  const rede = REDES.find((r) => r.valor === filtros.rede)!;
  const paineis = ETAPAS.map((e) => {
    const { pontos, redeUf } = evolucao(f, e.valor, filtros.rede);
    const notas = [
      redeUf !== filtros.rede ? `${f.municipio.uf}: rede estadual` : null,
      notaDaSerieDoMunicipio(
        nome,
        pontos.map((p) => p.ano),
        pontos.filter((p) => p.municipio !== null).map((p) => p.ano),
      ),
    ].filter(Boolean);
    return { titulo: e.rotulo, pontos, nota: notas.length ? notas.join(" · ") : undefined };
  });
  const ponto = paineis[ETAPAS.indexOf(etapa)]!.pontos.find((p) => p.ano === filtros.ano);
  const ideb = ponto?.municipio ?? null;
  // Sem o IDEB do município nesta etapa, rede e edição: o motivo real e a escolha que tem dados.
  const semIdeb =
    ideb === null
      ? semIdebNoMunicipio({
          nome,
          etapa: etapa.rotulo.toLowerCase(),
          ensinoMedio: etapa.valor === "EM",
          rede: rede.rotulo.toLowerCase(),
          redePublica: rede.valor === "PUBLICA",
          ano: filtros.ano,
          anosComIdeb: f.series.ideb.filter((s) => s.etapa === etapa.valor && s.rede === rede.valor && s.ideb !== null).map((s) => s.ano),
          temNaPublica: f.series.ideb.some((s) => s.etapa === etapa.valor && s.rede === "PUBLICA" && s.ano === filtros.ano && s.ideb !== null),
        })
      : null;
  const l = d.linha?.municipio ?? null;
  const idebsDaUf = d.linhasDaUf.map((x) => x.ideb);
  const posicao = l ? posicaoNaUf(idebsDaUf, l.ideb) : null;
  const empatados = l ? idebsDaUf.filter((v) => v === l.ideb).length - 1 : 0;
  const ativos = d.linha ? d.linha.celulas.filter(Boolean).length : 0;

  const censo = f.series.censo;
  const inicio = censo.find((c) => c.ano >= ANO_BASE_MATRICULAS);
  const fim = censo.filter((c) => c.ano <= filtros.ano).at(-1);
  const resumoDoAno = doAno.data ?? f.resumo;
  const populacao = resumoDoAno.populacao;
  const poucosNaUf = !d.carregandoTabela && idebsDaUf.length > 0 && idebsDaUf.length < MINIMO_NA_UF;
  const pib = resumoDoAno.pib_per_capita;
  // Série das escolas conectadas até o Censo da edição escolhida, não além dele.
  const anoDoCenso = resumoDoAno.censo.ano ?? Infinity;
  const internetEscolas = Object.entries(f.resumo.censo.escolas_publicas_com_internet_alunos ?? {})
    .filter((par): par is [string, number] => par[1] !== null)
    .map(([ano, valor]) => ({ ano: Number(ano), valor }))
    .filter((p) => p.ano <= anoDoCenso)
    .sort((a, b) => a.ano - b.ano);
  const semInternet = resumoDoAno.censo.alunos_publica_sem_internet;
  const etapasCenso = [
    { chave: "matriculas_infantil", rotulo: "Educação infantil" },
    { chave: "matriculas_fundamental", rotulo: "Ensino fundamental" },
    { chave: "matriculas_medio", rotulo: "Ensino médio" },
    { chave: "matriculas_eja", rotulo: "EJA" },
  ] as const;

  return (
    <>
      <button className="voltar" onClick={() => (window.history.length > 1 ? navegar(-1) : navegar({ pathname: "/", search }))}>
        ← Voltar
      </button>
      <CabecalhoAnalise
        sobrelinha={`Ficha do município · ${f.municipio.uf_nome} · ${f.municipio.regiao} · ${etapa.rotulo.toLowerCase()} · rede ${rede.rotulo.toLowerCase()} · ${filtros.ano}`}
        titulo={
          semIdeb
            ? `${nome} não tem IDEB da rede ${rede.rotulo.toLowerCase()} ${naEtapa(etapa.rotulo.toLowerCase())} em ${filtros.ano}.`
            : tituloDaFicha(nome, etapa.rotulo.toLowerCase(), ideb, { nome: f.municipio.uf_nome, ideb: ponto?.uf ?? null }, ponto?.brasil ?? null)
        }
        lead={[
          populacao.valor ? `${numero(populacao.valor)} habitantes (IBGE, ${populacao.ano})` : null,
          pib.valor ? `PIB per capita de R$ ${numero(pib.valor / 1000, 1)} mil (${pib.ano})` : null,
          fim ? `${numero(fim.escolas)} escolas e ${numero(fim.matriculas)} matrículas no Censo Escolar ${fim.ano}, todas as redes` : null,
        ]
          .filter(Boolean)
          .join(" · ")
          .concat(".")}
        numeros={
          // Posição, comparação por riqueza e alertas dependem do IDEB: sem ele, nenhum número no lugar de três traços.
          semIdeb
            ? []
            : [
                poucosNaUf
                  ? {
                      valor: numero(idebsDaUf.length),
                      descricao: (
                        <>
                          <b>municípios {em(f.municipio.uf_nome)} com IDEB nesta rede e etapa</b>: poucos para uma posição ou uma comparação por riqueza dizerem
                          algo
                        </>
                      ),
                    }
                  : {
                      valor: posicao !== null ? `${numero(posicao)}º` : "—",
                      descricao: d.carregandoTabela ? (
                        "calculando a posição na UF…"
                      ) : posicao !== null ? (
                        <>
                          <b>no IDEB {em(f.municipio.uf_nome)}</b>: {textoDaPosicao(posicao, idebsDaUf.length, empatados)}
                        </>
                      ) : (
                        "sem IDEB nesta edição"
                      ),
                    },
                {
                  valor: l?.diferenca_do_esperado_na_uf != null ? comSinal(l.diferenca_do_esperado_na_uf) : "—",
                  descricao:
                    l && l.diferenca_do_esperado_na_uf === null ? (
                      <>
                        <b>sem comparação por riqueza</b>: a UF tem menos de {MINIMO_NA_UF} municípios com IDEB nesta rede e etapa para comparar
                      </>
                    ) : (
                      <>
                        <b>pontos de IDEB em relação aos municípios de mesma riqueza</b> {em(f.municipio.uf_nome)}
                      </>
                    ),
                },
                {
                  valor: d.linha ? `${ativos} de ${ALERTAS.length}` : "—",
                  descricao: (
                    <>
                      <b>alertas da aba Onde agir</b> ativos neste município
                    </>
                  ),
                },
              ]
        }
      />

      {semIdeb && (
        <div className="aviso-cobertura" role="status">
          <p>
            <b>{semIdeb.motivo}</b> {semIdeb.complemento} Sem esse resultado, a posição na UF, a comparação com municípios parecidos e os alertas ficam de fora;
            a evolução nas outras etapas e os dados de escola seguem abaixo.
          </p>
          {semIdeb.acao && (
            <button
              className="botao"
              onClick={() => mudar({ ...(semIdeb.acao!.ano ? { ano: semIdeb.acao!.ano } : {}), ...(semIdeb.acao!.rede ? { rede: semIdeb.acao!.rede } : {}) })}
            >
              {semIdeb.acao.rotulo}
            </button>
          )}
        </div>
      )}

      <section className="secao">
        <div className="secao-cabeca">
          <h2>
            Como chegou até aqui
            <span>
              IDEB de cada etapa desde 2005, na rede {rede.rotulo.toLowerCase()}, com a UF e o Brasil como referência. A mesma escala nos três painéis.
            </span>
          </h2>
        </div>
        <EvolucaoIdeb paineis={paineis} nomeMunicipio={nome} siglaUf={f.municipio.uf} destaque={ETAPAS.indexOf(etapa)} />
      </section>

      {!semIdeb && (
        <section className="secao ficha-grade">
          <div>
            <div className="secao-cabeca">
              <h2>
                Com quem aprender
                <span>Municípios da mesma UF, de porte e renda parecidos, com IDEB pelo menos 0,5 ponto maior.</span>
              </h2>
            </div>
            {l ? (
              <div className="grafico">
                <ComparacaoPares
                  nome={nome}
                  ideb={l.ideb}
                  esperado={l.ideb_esperado_na_uf}
                  pares={pares.data ?? []}
                  uf={{ sigla: f.municipio.uf, ideb: ponto?.uf ?? null }}
                  brasil={ponto?.brasil ?? null}
                  aoAbrir={(c) => navegar({ pathname: `/municipio/${c}`, search })}
                />
                {pares.data?.length === 0 && <p className="grafico-sub">Nenhum município parecido na UF tem IDEB pelo menos 0,5 ponto maior.</p>}
              </div>
            ) : (
              <p className="nota-secao">{d.carregandoTabela ? "Carregando a comparação…" : "Sem IDEB nesta etapa, rede e edição para comparar."}</p>
            )}
          </div>

          <div>
            <div className="secao-cabeca">
              <h2>
                Alertas
                <span>Os mesmos critérios da aba Onde agir, calculados entre os municípios da UF.</span>
              </h2>
            </div>
            <ul className="lista-alertas">
              {ALERTAS.map((a, i) => {
                const c = d.linha?.celulas[i] ?? null;
                const semDado = !c && l !== null && semDadoParaOAlerta(a.chave, l);
                return (
                  <li key={a.chave} className={c ? "ativo" : semDado ? "sem-dado" : ""}>
                    <span className="marca" aria-hidden="true">
                      {c ? "!" : semDado ? "–" : "✓"}
                    </span>
                    <div>
                      <b>{a.titulo}</b>{" "}
                      {c ? (
                        <span className="valor">{valorDoAlerta(a.chave, c.texto, a.unidade)}</span>
                      ) : (
                        <span className="ok">{semDado ? "sem dado para avaliar" : "dentro do limite"}</span>
                      )}
                      <small>{a.criterio}</small>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      <section className="secao">
        <div className="secao-cabeca">
          <h2>
            Alunos e escolas
            <span>
              Matrículas de todas as redes, pública e privada, por etapa, no Censo Escolar de {ANO_BASE_MATRICULAS} (o primeiro com aulas presenciais) e no da
              edição escolhida. Mostra se cada etapa cresce ou encolhe no município; ao lado, quantos alunos da rede pública estudam em escolas sem internet
              para eles.
            </span>
          </h2>
        </div>
        {resumoDoAno.censo.ano === null ? (
          // Antes de 2021 não há Censo carregado: nada de traços, "0 de 0" ou a série de outros anos.
          <div className="aviso-cobertura" role="status">
            <p>
              <b>O Censo Escolar carregado começa em 2021.</b> Matrículas, escolas e internet aparecem a partir da edição de 2021 do IDEB.
            </p>
            <button className="botao" onClick={() => mudar({ ano: 2021 })}>
              Ver a edição de 2021
            </button>
          </div>
        ) : (
          <div className="ficha-escola">
            {!(inicio && fim && inicio.ano < fim.ano) && (
              <p className="nota-secao">
                <b>Matrículas.</b> A comparação começa em {ANO_BASE_MATRICULAS}, o primeiro Censo com aulas presenciais, e precisa de dois anos: escolha a
                edição de 2023 ou a de 2025.
              </p>
            )}
            {inicio && fim && inicio.ano < fim.ano && (
              <table className="tabela-simples">
                <thead>
                  <tr>
                    <th scope="col">Etapa</th>
                    <th scope="col" className="num">
                      {inicio.ano}
                    </th>
                    <th scope="col" className="num">
                      {fim.ano}
                    </th>
                    <th scope="col" className="num">
                      Variação
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {etapasCenso.map((e) => {
                    const a = inicio[e.chave];
                    const b = fim[e.chave];
                    return (
                      <tr key={e.chave}>
                        <th scope="row">{e.rotulo}</th>
                        <td className="num">{numero(a)}</td>
                        <td className="num">{numero(b)}</td>
                        <td className="num">{a ? percentualComSinal((100 * (b - a)) / a) : "—"}</td>
                      </tr>
                    );
                  })}
                  <tr className="total">
                    <th scope="row">Escolas</th>
                    <td className="num">{numero(inicio.escolas)}</td>
                    <td className="num">{numero(fim.escolas)}</td>
                    <td className="num">{comSinal(fim.escolas - inicio.escolas, 0)}</td>
                  </tr>
                </tbody>
              </table>
            )}
            <div className="ficha-internet">
              <h3>Internet para os alunos</h3>
              {semInternet.alunos > 0 ? (
                <div className="numero">
                  <div className="v num">{semInternet.percentual !== null ? `${numero(semInternet.percentual)}%` : "—"}</div>
                  <div className="d">
                    <b>dos alunos da rede pública</b> estudam em escolas sem internet para eles ({numero(semInternet.sem_internet)} de{" "}
                    {numero(semInternet.alunos)}
                    {resumoDoAno.censo.ano ? `, Censo Escolar ${resumoDoAno.censo.ano}` : ""})
                  </div>
                </div>
              ) : (
                <p>Sem alunos na rede pública do município neste Censo.</p>
              )}
              {internetEscolas.length > 1 && (
                <figure>
                  <figcaption>Escolas públicas com internet para os alunos</figcaption>
                  <BarrasPorAno
                    pontos={internetEscolas}
                    atipicos={anosAtipicos(internetEscolas)}
                    rotulo={`Escolas públicas com internet para os alunos: ${internetEscolas.map((p) => `${numero(p.valor)}% em ${p.ano}`).join(", ")}`}
                  />
                  <p>Aqui a conta é por escola, e não por aluno: escolas pequenas pesam o mesmo que as grandes. {leituraDaInternet(internetEscolas)}</p>
                </figure>
              )}
            </div>
          </div>
        )}
      </section>
    </>
  );
}
