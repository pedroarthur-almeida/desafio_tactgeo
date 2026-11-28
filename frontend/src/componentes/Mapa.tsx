/**
 * Mapa coroplético dos municípios em SVG. Projeção plana com correção da longitude
 * pela latitude média (equirretangular), suficiente para um estado ou para o país.
 * Fernando de Noronha, longe do continente, aparece num detalhe à parte.
 */

import { useEffect, useMemo, useState } from "react";

import type { Contornos } from "../api/tipos";
import { useSemMovimento } from "../util/ganchos";

const FERNANDO_DE_NORONHA = 2605459;
/** Preenchimento dos municípios sem dado: hachura, para não parecer o valor mais baixo da escala. */
export const SEM_DADO = "url(#mapa-sem-dado)";
const LARGURA = 900;

type Feicao = Contornos["features"][number];
type Ponto = [number, number];

function aneis(f: Feicao): Ponto[][] {
  return (f.geometry.type === "Polygon" ? f.geometry.coordinates : f.geometry.coordinates.flat()) as Ponto[][];
}

function limites(lista: Feicao[]): [number, number, number, number] {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const f of lista)
    for (const anel of aneis(f))
      for (const [x, y] of anel) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  return [x0, y0, x1, y1];
}

function criarProjecao(lista: Feicao[], largura: number, altura: number, margem: number) {
  const [x0, y0, x1, y1] = limites(lista);
  const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
  const escala = Math.min((largura - 2 * margem) / ((x1 - x0) * k), (altura - 2 * margem) / (y1 - y0));
  const dx = (largura - (x1 - x0) * k * escala) / 2;
  const dy = (altura - (y1 - y0) * escala) / 2;
  return ([x, y]: Ponto): Ponto => [dx + (x - x0) * k * escala, dy + (y1 - y) * escala];
}

function caminho(f: Feicao, projetar: (p: Ponto) => Ponto): string {
  const poligonos = (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates) as Ponto[][][];
  return poligonos
    .map((poligono) =>
      poligono
        .map((anel) => "M" + anel.map((p) => projetar(p).map((v) => v.toFixed(1)).join(",")).join("L") + "Z")
        .join(""),
    )
    .join("");
}

export interface PropsMapa {
  contornos: Contornos;
  corDe: (codigo: number) => string;
  selecionado: number | null;
  aoSelecionar: (codigo: number) => void;
  aoPassar: (codigo: number | null, evento?: React.MouseEvent) => void;
  rotulo: string;
  /** Legenda, mostrada abaixo do mapa ao lado do detalhe de Fernando de Noronha. */
  legenda: React.ReactNode;
}

export function Mapa({ contornos, corDe, selecionado, aoSelecionar, aoPassar, rotulo, legenda }: PropsMapa) {
  const semMovimento = useSemMovimento();
  const [aceso, setAceso] = useState(semMovimento);

  const desenho = useMemo(() => {
    const principais = contornos.features.filter((f) => f.properties.codigo !== FERNANDO_DE_NORONHA);
    const ilha = contornos.features.find((f) => f.properties.codigo === FERNANDO_DE_NORONHA);
    const [x0, y0, x1, y1] = limites(principais);
    const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
    const altura = Math.round((LARGURA * (y1 - y0)) / ((x1 - x0) * k)) + 12;
    const projetar = criarProjecao(principais, LARGURA, altura, 6);
    const caminhos = principais.map((f) => {
      const xs = aneis(f)[0]!.map((p) => projetar(p)[0]);
      const centroX = xs.reduce((a, b) => a + b, 0) / xs.length;
      // O mapa acende de leste para oeste, como o sol nascendo pelo litoral.
      return { codigo: f.properties.codigo, d: caminho(f, projetar), atraso: Math.round(((LARGURA - centroX) / LARGURA) * 1100) };
    });
    const ilhaDesenho = ilha ? { codigo: ilha.properties.codigo, d: caminho(ilha, criarProjecao([ilha], 52, 38, 6)) } : null;
    return { altura, caminhos, ilha: ilhaDesenho };
  }, [contornos]);

  useEffect(() => {
    if (semMovimento) return;
    const quadro = requestAnimationFrame(() => requestAnimationFrame(() => setAceso(true)));
    return () => cancelAnimationFrame(quadro);
  }, [semMovimento]);

  // O município selecionado é desenhado por último, com a borda por cima dos vizinhos.
  const ordenados = useMemo(
    () => [...desenho.caminhos].sort((a, b) => Number(a.codigo === selecionado) - Number(b.codigo === selecionado)),
    [desenho.caminhos, selecionado],
  );

  return (
    <>
      <div className="mapa-caixa">
        <svg className="mapa" viewBox={`0 0 ${LARGURA} ${desenho.altura}`} role="img" aria-label={rotulo} onMouseLeave={() => aoPassar(null)}>
          <defs>
            <pattern id="mapa-sem-dado" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" fill="rgba(255,255,255,.05)" />
              <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(255,255,255,.22)" strokeWidth="1.4" />
            </pattern>
          </defs>
          {ordenados.map((c) => (
            <path
              key={c.codigo}
              d={c.d}
              className={`${aceso ? "" : "oculto"} ${c.codigo === selecionado ? "selecionado" : ""}`}
              style={{ fill: corDe(c.codigo), transitionDelay: aceso && !semMovimento ? `${c.atraso}ms, 0ms, 0ms` : undefined }}
              onClick={() => aoSelecionar(c.codigo)}
              onMouseMove={(e) => aoPassar(c.codigo, e)}
            />
          ))}
        </svg>
      </div>
      <div className="mapa-rodape">
        {legenda}
        {desenho.ilha && (
        <button className="ilha" onClick={() => aoSelecionar(desenho.ilha!.codigo)} aria-label="Fernando de Noronha">
          <svg width="52" height="38" viewBox="0 0 52 38" aria-hidden="true">
            <path d={desenho.ilha.d} style={{ fill: corDe(desenho.ilha.codigo), stroke: "var(--noite)" }} />
          </svg>
          <span>
            Fernando de
            <br />
            Noronha
          </span>
        </button>
        )}
      </div>
    </>
  );
}
