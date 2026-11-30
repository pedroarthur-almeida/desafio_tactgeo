/** Abertura da Visão geral: a conclusão principal, três números com contexto e o mapa do IDEB. */

import { useMemo } from "react";

import type { Contornos, IdebOficial, LinhaMunicipio } from "../../api/tipos";
import { Contagem } from "../../componentes/Contagem";
import { useDica } from "../../componentes/Dica";
import { Mapa, SEM_DADO } from "../../componentes/Mapa";
import { MINIMO_MUNICIPIOS } from "../../hooks/useCobertura";
import { comSinal, lista, numero } from "../../util/formato";
import { faixasDoMapa } from "./mapa";

const RAMPA = ["var(--luz-1)", "var(--luz-2)", "var(--luz-3)", "var(--luz-4)", "var(--luz-5)", "var(--luz-6)"];

/** Curvas de nível em volta do "sol" (o horizonte do logo), como textura do fundo. */
function Curvas() {
  const linhas = useMemo(() => {
    const [cx, cy] = [1080, 760];
    return Array.from({ length: 26 }, (_, n) => {
      const i = n + 1;
      const r = 60 + i * 34 + Math.sin(i * 1.7) * 6;
      const pontos: string[] = [];
      for (let a = Math.PI; a <= 2 * Math.PI + 0.001; a += Math.PI / 90) {
        const onda = 1 + 0.035 * Math.sin(a * 5 + i * 0.9) + 0.02 * Math.sin(a * 11 + i);
        pontos.push(`${(cx + Math.cos(a) * r * 1.35 * onda).toFixed(1)},${(cy + Math.sin(a) * r * onda).toFixed(1)}`);
      }
      return { pontos: pontos.join(" "), opacidade: (0.11 - i * 0.003).toFixed(3) };
    });
  }, []);
  return (
    <svg className="curvas" viewBox="0 0 1600 700" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {linhas.map((l, i) => (
        <polyline key={i} points={l.pontos} fill="none" stroke={`rgba(242,164,58,${l.opacidade})`} strokeWidth={1} />
      ))}
    </svg>
  );
}

/** Régua com o IDEB das 27 UFs, destacando a do recorte. */
function ReguaUfs({ ufs, sigla, brasil }: { ufs: IdebOficial[]; sigla: string; brasil: number | null }) {
  const valores = ufs.map((u) => u.ideb!);
  const min = Math.floor(Math.min(...valores) * 2) / 2;
  const max = Math.ceil(Math.max(...valores) * 2) / 2;
  const x = (v: number) => 6 + ((v - min) / (max - min)) * 288;
  const atual = ufs.find((u) => u.uf === sigla);
  return (
    <svg width="100%" viewBox="0 0 300 46" style={{ marginTop: 6, display: "block" }} role="img" aria-label="IDEB das 27 UFs">
      <line x1={6} x2={294} y1={22} y2={22} stroke="rgba(255,255,255,.12)" />
      {ufs
        .filter((u) => u.uf !== sigla)
        .map((u) => (
          <circle key={u.uf} cx={x(u.ideb!)} cy={22} r={3.2} fill="rgba(238,241,246,.35)">
            <title>{`${u.uf}: ${numero(u.ideb, 1)}`}</title>
          </circle>
        ))}
      {brasil !== null && (
        <>
          <line x1={x(brasil)} x2={x(brasil)} y1={13} y2={31} stroke="#9aa6bb" strokeDasharray="2 2" />
          <text x={x(brasil)} y={9} fill="#9aa6bb" fontSize={10.5} textAnchor="middle">
            Brasil
          </text>
        </>
      )}
      {atual && (
        <>
          <circle cx={x(atual.ideb!)} cy={22} r={5.5} fill="#f2a43a" stroke="#0b1220" strokeWidth={2} />
          <text x={x(atual.ideb!)} y={43} fill="#f2a43a" fontSize={10.5} fontWeight={600} textAnchor="middle">
            {sigla}
          </text>
        </>
      )}
    </svg>
  );
}

export interface PropsAbertura {
  sobrelinha: string;
  manchete: string;
  lead: string;
  ideb: number | null;
  ano: number;
  /** A manchete já diz a posição entre as UFs: o número mostra só a régua. */
  posicaoNaManchete: boolean;
  posicao: { lugar: number; total: number; ufs: IdebOficial[]; sigla: string; empatadas: string[] } | null;
  brasil: number | null;
  /** Variação desde a edição anterior, no recorte e no Brasil. */
  variacao: { recorte: number; brasil: number | null; anterior: number } | null;
  /** Municípios cujo IDEB subiu desde a edição anterior, entre os que têm as duas edições. */
  subiram: { quantos: number; total: number } | null;
  linhas: LinhaMunicipio[];
  contornos: Contornos;
  selecionado: number | null;
  aoSelecionar: (codigo: number) => void;
  /** Texto da dica para municípios sem IDEB na etapa e rede escolhidas. */
  semDado: string;
}

export function Abertura(p: PropsAbertura) {
  const dica = useDica();
  const faixas = useMemo(() => faixasDoMapa(p.linhas.map((l) => l.ideb)), [p.linhas]);
  const porCodigo = useMemo(() => new Map(p.linhas.map((l) => [l.municipio, l])), [p.linhas]);
  const nomes = useMemo(() => new Map(p.contornos.features.map((f) => [f.properties.codigo, f.properties.nome])), [p.contornos]);
  const algumSemDado = p.contornos.features.some((f) => !porCodigo.has(f.properties.codigo));

  const corDe = (codigo: number) => {
    const linha = porCodigo.get(codigo);
    if (!linha) return SEM_DADO;
    let i = 0;
    while (i < faixas.cortes.length && linha.ideb >= faixas.cortes[i]!) i++;
    return RAMPA[i]!;
  };

  return (
    <section className="abertura" aria-labelledby="manchete">
      <Curvas />
      <div className="abertura-grade">
        <div>
          <div className="sobrelinha">{p.sobrelinha}</div>
          <h1 id="manchete">{p.manchete}</h1>
          <p className="lead">{p.lead}</p>
          <div className="numeros">
            {p.ideb !== null && (
              <div className="numero">
                <div className="v">
                  <Contagem valor={p.ideb} casas={1} />
                </div>
                <div className="d">
                  {p.posicao ? (
                    <>
                      <b>de IDEB em {p.ano}</b>
                      {!p.posicaoNaManchete && (
                        <>
                          , {p.posicao.lugar}º entre as {p.posicao.total} UFs
                          {p.posicao.empatadas.length > 0 && <>, empatado com {lista(p.posicao.empatadas)}</>}
                        </>
                      )}
                      {p.brasil !== null && <> · Brasil {numero(p.brasil, 1)}</>}
                      <ReguaUfs ufs={p.posicao.ufs} sigla={p.posicao.sigla} brasil={p.brasil} />
                    </>
                  ) : (
                    <>
                      <b>de IDEB do Brasil em {p.ano}</b> nesta etapa e rede
                    </>
                  )}
                </div>
              </div>
            )}
            {p.variacao && (
              <div className="numero">
                <div className="v">{comSinal(p.variacao.recorte)}</div>
                <div className="d">
                  <b>ponto desde {p.variacao.anterior}</b>
                  {p.posicao && p.variacao.brasil !== null && <> · Brasil {comSinal(p.variacao.brasil)}</>}
                </div>
              </div>
            )}
            {p.subiram &&
              // Com poucos municípios, um percentual não informa nada: a contagem diz o mesmo sem exagero.
              (p.subiram.total < MINIMO_MUNICIPIOS ? (
                <div className="numero">
                  <div className="v">
                    {numero(p.subiram.quantos)}
                    <small> de {numero(p.subiram.total)}</small>
                  </div>
                  <div className="d">
                    <b>{p.subiram.quantos === 1 ? "subiu o IDEB" : "subiram o IDEB"}</b> desde a edição anterior, entre os municípios com resultado nesta etapa
                    e rede.
                  </div>
                </div>
              ) : (
                <div className="numero">
                  <div className="v">
                    {numero((100 * p.subiram.quantos) / p.subiram.total)}
                    <small>%</small>
                  </div>
                  <div className="d">
                    <b>dos municípios subiram o IDEB</b> desde a edição anterior ({numero(p.subiram.quantos)} de {numero(p.subiram.total)}).
                  </div>
                </div>
              ))}
          </div>
        </div>

        {p.linhas.length === 0 ? (
          // Um mapa inteiro hachurado não diz nada: no lugar dele, o porquê, que o aviso abaixo detalha.
          <div className="mapa-area mapa-vazio">
            <h2>Sem IDEB por município</h2>
            <p>O mapa pinta cada município pelo IDEB, e nesta etapa, rede e edição nenhum tem resultado. O aviso abaixo explica por quê e o que escolher.</p>
          </div>
        ) : (
          <div className="mapa-area">
            <div className="mapa-topo">
              <div>
                <h2>Onde o IDEB é mais alto</h2>
                <p>Quanto mais claro, maior o IDEB. Clique num município.</p>
              </div>
            </div>
            <Mapa
              contornos={p.contornos}
              corDe={corDe}
              selecionado={p.selecionado}
              aoSelecionar={p.aoSelecionar}
              rotulo="IDEB por município"
              aoPassar={(codigo, evento) => {
                if (codigo === null || !evento) return dica.esconder();
                const linha = porCodigo.get(codigo);
                dica.mostrar(
                  linha ? (
                    <>
                      <b>{linha.municipio_nome}</b>
                      <br />
                      IDEB <b>{numero(linha.ideb, 1)}</b>
                      {linha.ideb_anterior !== null && <span className="c"> ({numero(linha.ideb_anterior, 1)} na edição anterior)</span>}
                    </>
                  ) : (
                    <>
                      <b>{nomes.get(codigo) ?? "Município"}</b>
                      <br />
                      <span className="c">{p.semDado}</span>
                    </>
                  ),
                  evento,
                );
              }}
              legenda={
                <div className="legenda">
                  <div className="titulo-leg">IDEB</div>
                  <div className="escala">
                    {RAMPA.map((cor, i) => (
                      <div key={cor}>
                        <i style={{ background: cor }} />
                        <span>{faixas.rotulos[i]}</span>
                      </div>
                    ))}
                    {algumSemDado && (
                      <div className="sem-dado">
                        <i />
                        <span>sem IDEB</span>
                      </div>
                    )}
                  </div>
                </div>
              }
            />
          </div>
        )}
      </div>
    </section>
  );
}
