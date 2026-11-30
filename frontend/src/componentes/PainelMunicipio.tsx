/** Painel lateral com o resumo de um município, aberto ao clicar no mapa ou num gráfico. */

import { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router";

import { useParesDoMunicipio } from "../api/consultas";
import type { Desigualdade, LinhaMunicipio } from "../api/tipos";
import { ETAPAS, useFiltros } from "../filtros";
import { ALERTAS } from "../hooks/useOndeAgir";
import { valorDoAlerta } from "../paginas/ficha/textos";
import { IDEB_QUASE_MAXIMO } from "./graficos/calculos";
import { comSinal, numero } from "../util/formato";
import { pontos } from "../paginas/visao-geral/textos";

const ALERTA = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
    <path d="M12 9v4M12 17h.01" />
    <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
  </svg>
);

/**
 * Os mesmos alertas do Onde agir. O de anos finais depende da série de todas as edições e
 * fica para a ficha completa.
 */
function pontosDeAtencao(m: LinhaMunicipio): string[] {
  const contexto = { recorrentes: new Set<number>(), limiteNota: null };
  return ALERTAS.filter((a) => a.chave !== "anos-finais").flatMap((a) => {
    const c = a.avaliar(m, contexto);
    return c ? [`${a.titulo}: ${valorDoAlerta(a.chave, c.texto, a.unidade)}.`] : [];
  });
}

function Trajetoria({ m, desigualdade }: { m: LinhaMunicipio; desigualdade: Desigualdade | undefined }) {
  const serie = desigualdade?.municipios.find((x) => x.municipio === m.municipio)?.serie;
  const faixas = desigualdade?.recorte ?? [];
  if (!serie || faixas.length < 2) return null;
  const anos = faixas.map((f) => f.ano);
  const valores = [...faixas.map((f) => f.mediana), ...Object.values(serie)];
  const lo = Math.floor(Math.min(...valores));
  const hi = Math.ceil(Math.max(...valores));
  const x = (i: number) => 8 + (i * 344) / (anos.length - 1);
  const y = (v: number) => 8 + (1 - (v - lo) / Math.max(1, hi - lo)) * 92;
  const linha = (vals: (number | undefined)[]) =>
    vals
      .map((v, i) => (v === undefined ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`))
      .filter(Boolean)
      .join(" ");
  const doMunicipio = anos.map((a) => serie[String(a)]);
  return (
    <div className="bloco">
      <h3>IDEB desde {anos[0]}</h3>
      <svg width="100%" viewBox="0 0 360 120" role="img" aria-label={`Evolução do IDEB de ${m.municipio_nome}`}>
        <polyline points={linha(faixas.map((f) => f.mediana))} style={{ fill: "none", stroke: "var(--neutro)", strokeWidth: 2, strokeDasharray: "4 4" }} />
        <polyline points={linha(doMunicipio)} style={{ fill: "none", stroke: "var(--serie)", strokeWidth: 2.4, strokeLinejoin: "round" }} />
        {doMunicipio.map((v, i) => (v === undefined ? null : <circle key={i} cx={x(i)} cy={y(v)} r={2.6} style={{ fill: "var(--serie)" }} />))}
        <text x="8" y="118" style={{ fontSize: 10.5, fill: "var(--texto-3)" }}>
          {anos[0]}
        </text>
        <text x="352" y="118" textAnchor="end" style={{ fontSize: 10.5, fill: "var(--texto-3)" }}>
          {anos[anos.length - 1]}
        </text>
      </svg>
      <div style={{ display: "flex", gap: 16, fontSize: 12, color: "var(--texto-2)", marginTop: 4 }}>
        <span>
          <b style={{ color: "var(--serie)" }}>━</b> {m.municipio_nome}
        </span>
        <span>
          <b style={{ color: "var(--neutro)" }}>┅</b> mediana dos municípios
        </span>
      </div>
    </div>
  );
}

export function PainelMunicipio({
  municipio,
  desigualdade,
  aoFechar,
  aoSelecionar,
}: {
  municipio: LinhaMunicipio | null;
  desigualdade: Desigualdade | undefined;
  aoFechar: () => void;
  aoSelecionar: (codigo: number) => void;
}) {
  const fechar = useRef<HTMLButtonElement>(null);
  const { search } = useLocation();
  const [filtros] = useFiltros();
  const pares = useParesDoMunicipio(municipio?.municipio ?? null, filtros);
  useEffect(() => {
    if (!municipio) return;
    fechar.current?.focus({ preventScroll: true });
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && aoFechar();
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [municipio, aoFechar]);

  const m = municipio;
  const dif = m?.diferenca_do_esperado_na_uf ?? null;
  const posicao = dif === null ? 50 : Math.max(3, Math.min(97, 50 + (dif / 2.5) * 50));
  const alertas = m ? pontosDeAtencao(m) : [];
  const etapa = ETAPAS.find((e) => e.valor === filtros.etapa)!.rotulo.toLowerCase();

  return (
    <aside className={`painel-mun ${m ? "aberto" : ""}`} aria-hidden={!m} aria-label={m ? `Resumo de ${m.municipio_nome}` : undefined}>
      {m && (
        <>
          <button ref={fechar} className="fechar" aria-label="Fechar" onClick={aoFechar}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
          <h2>{m.municipio_nome}</h2>
          <div className="sub">
            {m.populacao ? `${numero(m.populacao)} habitantes` : m.uf}
            {m.pib_per_capita ? ` · PIB per capita de R$ ${numero(m.pib_per_capita / 1000, 1)} mil` : ""}
          </div>
          <div className="metricas">
            <div className="metrica">
              <div className="r">IDEB {filtros.ano}</div>
              <div className="v num">{numero(m.ideb, 1)}</div>
              <div className="d">
                {m.variacao !== null ? (
                  <span style={{ color: m.variacao >= 0 ? "var(--bom)" : "var(--ruim)" }}>
                    {comSinal(m.variacao)} desde {filtros.ano - 2}
                  </span>
                ) : (
                  etapa
                )}
              </div>
            </div>
            <div className="metrica">
              <div className="r">Nota no SAEB</div>
              <div className="v num">{numero(m.nota_media, 1)}</div>
              <div className="d">0 a 10, português e matemática</div>
            </div>
            <div className="metrica">
              <div className="r">Aprovação</div>
              <div className="v num">{m.rendimento !== null ? `${numero(m.rendimento * 100)}%` : "sem dado"}</div>
              <div className="d">dos alunos passaram de ano</div>
            </div>
          </div>
          <p className="explica-ideb">O IDEB é a nota multiplicada pela aprovação, numa escala de 0 a 10.</p>
          {m.ideb >= IDEB_QUASE_MAXIMO && (
            <p className="aviso-maximo">
              IDEB de {numero(IDEB_QUASE_MAXIMO, 1)} ou mais está quase no máximo da escala: nota e aprovação perto do teto. Vale conferir antes de tomar como
              exemplo.
            </p>
          )}
          {dif !== null && (
            <div className="bloco">
              <h3>Comparado a municípios de mesma riqueza</h3>
              <p>
                Municípios {m.uf ? `de ${m.uf} ` : ""}com PIB per capita parecido costumam ter IDEB{" "}
                <b style={{ color: "var(--texto)" }}>{numero(m.ideb_esperado_na_uf, 1)}</b>; {m.municipio_nome} tem {numero(m.ideb, 1)}.
              </p>
              <div className="regua">
                <div className="linha" />
                <div className="marca" style={{ left: `${posicao}%` }} />
                <span className="rot" style={{ left: 0 }}>
                  abaixo
                </span>
                <span className="rot" style={{ left: "50%", translate: "-50% 0" }}>
                  como os parecidos
                </span>
                <span className="rot" style={{ right: 0 }}>
                  acima
                </span>
              </div>
              <p>
                {Math.abs(dif) < 0.3 ? (
                  "Na mesma faixa dos municípios de riqueza parecida: a renda explica o resultado."
                ) : (
                  <>
                    <b style={{ color: "var(--texto)" }}>
                      {pontos(dif)} {dif > 0 ? "acima" : "abaixo"}
                    </b>{" "}
                    deles: {dif > 0 ? "vai além do que a riqueza do município explicaria." : "rende menos do que a riqueza do município permitiria."}
                  </>
                )}
              </p>
            </div>
          )}
          <Trajetoria m={m} desigualdade={desigualdade} />
          {alertas.length > 0 && (
            <div className="bloco">
              <h3>Pontos de atenção</h3>
              {alertas.map((a) => (
                <div key={a} className="alerta">
                  {ALERTA}
                  <span>{a}</span>
                </div>
              ))}
            </div>
          )}
          <div className="bloco">
            <h3>Com quem aprender</h3>
            {!pares.data ? (
              <p>{pares.error ? "Não foi possível carregar a comparação." : "Carregando…"}</p>
            ) : pares.data.length ? (
              pares.data.map((p) => (
                <button key={p.municipio} className="par" onClick={() => aoSelecionar(p.municipio)}>
                  <span>
                    <b>{p.municipio_nome}</b>
                    <br />
                    <em>porte e renda parecidos</em>
                  </span>
                  <span className="num">{numero(p.ideb, 1)}</span>
                </button>
              ))
            ) : (
              <p>Nenhum município de porte e renda parecidos na UF tem IDEB pelo menos 0,5 ponto maior.</p>
            )}
          </div>
          <Link className="botao botao-ficha" to={{ pathname: `/municipio/${m.municipio}`, search }}>
            Ver a ficha completa de {m.municipio_nome} →
          </Link>
        </>
      )}
    </aside>
  );
}
