/** Abertura do Panorama: a conclusão principal, três números com contexto e o mapa. */

import { useMemo, useState } from "react";

import type { Contornos, IdebOficial, LinhaMunicipio } from "../../api/tipos";
import { Contagem } from "../../componentes/Contagem";
import { useDica } from "../../componentes/Dica";
import { Mapa, SEM_DADO } from "../../componentes/Mapa";
import { comSinal, lista, numero } from "../../util/formato";

type Indicador = "ideb" | "dif" | "internet";

const RAMPA = ["var(--luz-1)", "var(--luz-2)", "var(--luz-3)", "var(--luz-4)", "var(--luz-5)", "var(--luz-6)"];
const DIVERGENTE = ["var(--div-1)", "var(--div-2)", "var(--div-3)", "var(--div-4)", "var(--div-5)"];

const INDICADORES: Record<
  Indicador,
  {
    botao: string;
    titulo: string;
    sub: string;
    legenda: string;
    valor: (l: LinhaMunicipio) => number | null;
    cortes: number[];
    cores: string[];
    rotulos: string[];
    dica: (l: LinhaMunicipio) => React.ReactNode;
  }
> = {
  ideb: {
    botao: "IDEB",
    titulo: "Onde o IDEB é mais alto",
    sub: "Quanto mais claro, maior o IDEB. Clique num município.",
    legenda: "IDEB",
    valor: (l) => l.ideb,
    cortes: [5.0, 5.5, 6.0, 6.5, 7.0],
    cores: RAMPA,
    rotulos: ["< 5,0", "5,0", "5,5", "6,0", "6,5", "≥ 7,0"],
    dica: (l) => (
      <>
        IDEB <b>{numero(l.ideb, 1)}</b>
        {l.ideb_anterior !== null && <span className="c"> ({numero(l.ideb_anterior, 1)} na edição anterior)</span>}
      </>
    ),
  },
  dif: {
    botao: "Acima ou abaixo do esperado",
    titulo: "Quem vai além do esperado para a própria renda",
    sub: "IDEB comparado ao de municípios de mesma riqueza na UF.",
    legenda: "Pontos de IDEB em relação ao esperado",
    valor: (l) => l.diferenca_do_esperado_na_uf,
    cortes: [-1, -0.3, 0.3, 1],
    cores: DIVERGENTE,
    rotulos: ["≤ −1,0", "−0,3", "esperado", "+0,3", "≥ +1,0"],
    dica: (l) => (
      <>
        IDEB <b>{numero(l.ideb, 1)}</b>, esperado {numero(l.ideb_esperado_na_uf, 1)} <span className="c">({comSinal(l.diferenca_do_esperado_na_uf)})</span>
      </>
    ),
  },
  internet: {
    botao: "Internet para os alunos",
    titulo: "Onde a internet chega aos alunos",
    sub: "Alunos da rede em escolas com internet para uso dos alunos (Censo Escolar).",
    legenda: "Alunos em escolas com internet para os alunos",
    valor: (l) => (l.alunos ? (1 - (l.alunos_sem_internet ?? 0) / l.alunos) * 100 : null),
    cortes: [20, 35, 50, 65, 80],
    cores: RAMPA,
    rotulos: ["< 20%", "20%", "35%", "50%", "65%", "≥ 80%"],
    dica: (l) => (
      <>
        <b>{numero((1 - (l.alunos_sem_internet ?? 0) / l.alunos!) * 100)}%</b> dos alunos em escolas com internet para eles{" "}
        <span className="c">({numero(l.alunos_sem_internet)} sem)</span>
      </>
    ),
  },
};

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
  posicao: { lugar: number; total: number; ufs: IdebOficial[]; sigla: string; empatadas: string[] } | null;
  brasil: number | null;
  /** Nulo quando a edição é anterior ao primeiro Censo Escolar da série. */
  semInternet: { alunos: number; percentual: number | null; percentualBrasil: number | null } | null;
  distancia: { atual: number; inicial: number; anoInicial: number } | null;
  linhas: LinhaMunicipio[];
  contornos: Contornos;
  selecionado: number | null;
  aoSelecionar: (codigo: number) => void;
  /** Texto da dica para municípios sem IDEB na etapa e rede escolhidas. */
  semDado: string;
}

export function Abertura(p: PropsAbertura) {
  const [escolhido, setIndicador] = useState<Indicador>("ideb");
  // Só os indicadores com algum dado no recorte (sem Censo antes de 2021, por exemplo).
  const disponiveis = (Object.keys(INDICADORES) as Indicador[]).filter((k) => p.linhas.some((l) => INDICADORES[k].valor(l) !== null));
  const indicador: Indicador = disponiveis.includes(escolhido) ? escolhido : "ideb";
  const dica = useDica();
  const def = useMemo(() => {
    const base = INDICADORES[indicador];
    if (indicador !== "ideb") return base;
    const valores = p.linhas.map((l) => l.ideb).sort((a, b) => a - b);
    if (valores.length < 12) return base;
    const cortes = [1, 2, 3, 4, 5].map((k) => Math.round(valores[Math.floor((k * valores.length) / 6)]! * 10) / 10);
    const unicos = cortes.filter((c, i) => i === 0 || c > cortes[i - 1]!);
    if (unicos.length < 5) return base;
    return {
      ...base,
      cortes: unicos,
      rotulos: [`< ${numero(unicos[0], 1)}`, ...unicos.slice(0, 4).map((c) => numero(c, 1)), `≥ ${numero(unicos[4], 1)}`],
    };
  }, [indicador, p.linhas]);
  const porCodigo = useMemo(() => new Map(p.linhas.map((l) => [l.municipio, l])), [p.linhas]);
  const nomes = useMemo(() => new Map(p.contornos.features.map((f) => [f.properties.codigo, f.properties.nome])), [p.contornos]);
  const algumSemDado = p.contornos.features.some((f) => !porCodigo.has(f.properties.codigo));

  const corDe = (codigo: number) => {
    const linha = porCodigo.get(codigo);
    const v = linha ? def.valor(linha) : null;
    if (v === null) return SEM_DADO;
    let i = 0;
    while (i < def.cortes.length && v >= def.cortes[i]!) i++;
    return def.cores[i]!;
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
                      <b>
                        {p.posicao.lugar}º entre as {p.posicao.total} UFs
                      </b>{" "}
                      no IDEB desta etapa
                      {p.posicao.empatadas.length > 0 && <>, empatado com {lista(p.posicao.empatadas)}</>}
                      <ReguaUfs ufs={p.posicao.ufs} sigla={p.posicao.sigla} brasil={p.brasil} />
                    </>
                  ) : (
                    <b>IDEB do Brasil nesta etapa e rede</b>
                  )}
                </div>
              </div>
            )}
            {p.semInternet && (
              <div className="numero">
                <div className="v">
                  {p.semInternet.alunos >= 1e6 ? (
                    <>
                      <Contagem valor={p.semInternet.alunos / 1e6} casas={1} />
                      <small> mi</small>
                    </>
                  ) : (
                    <>
                      <Contagem valor={p.semInternet.alunos / 1000} />
                      <small> mil</small>
                    </>
                  )}
                </div>
                <div className="d">
                  <b>alunos da rede pública em escolas sem internet para os alunos</b>
                  {p.semInternet.percentual !== null && <>, {numero(p.semInternet.percentual)}% do total</>}.
                  {p.semInternet.percentualBrasil !== null && <> No Brasil, são {numero(p.semInternet.percentualBrasil)}%.</>}
                </div>
              </div>
            )}
            {p.distancia && (
              <div className="numero">
                <div className="v">
                  <Contagem valor={p.distancia.atual} casas={1} />
                </div>
                <div className="d">
                  <b>ponto de IDEB separa os 10% melhores dos 10% piores municípios.</b> Em {p.distancia.anoInicial}, eram {numero(p.distancia.inicial, 1)}.
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mapa-area">
          <div className="mapa-topo">
            <div>
              <h2>{def.titulo}</h2>
              <p>{def.sub}</p>
            </div>
            <div className="alternador" role="group" aria-label="Indicador do mapa">
              {disponiveis.map((chave) => (
                <button key={chave} aria-pressed={chave === indicador} onClick={() => setIndicador(chave)}>
                  {INDICADORES[chave].botao}
                </button>
              ))}
            </div>
          </div>
          <Mapa
            contornos={p.contornos}
            corDe={corDe}
            selecionado={p.selecionado}
            aoSelecionar={p.aoSelecionar}
            rotulo={def.titulo}
            aoPassar={(codigo, evento) => {
              const linha = codigo !== null ? porCodigo.get(codigo) : undefined;
              if (codigo === null || !evento) return dica.esconder();
              if (!linha) {
                return dica.mostrar(
                  <>
                    <b>{nomes.get(codigo) ?? "Município"}</b>
                    <br />
                    <span className="c">{p.semDado}</span>
                  </>,
                  evento,
                );
              }
              dica.mostrar(
                <>
                  <b>{linha.municipio_nome}</b>
                  <br />
                  {def.valor(linha) === null ? "Sem dado" : def.dica(linha)}
                </>,
                evento,
              );
            }}
            legenda={
              <div className="legenda">
                <div className="titulo-leg">{def.legenda}</div>
                <div className="escala">
                  {def.cores.map((cor, i) => (
                    <div key={cor + i}>
                      <i style={{ background: cor }} />
                      <span>{def.rotulos[i]}</span>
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
      </div>
    </section>
  );
}
