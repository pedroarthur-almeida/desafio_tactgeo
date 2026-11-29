/**
 * Mapa coroplético dos municípios em SVG. Projeção plana com correção da longitude
 * pela latitude média (equirretangular), suficiente para um estado ou para o país.
 * Fernando de Noronha, longe do continente, aparece num detalhe à parte.
 *
 * Os municípios são pintados num canvas: o Brasil tem 5.570 polígonos, e redesenhá-los
 * em SVG a cada troca de filtro travava a página. Os contornos são preparados uma vez
 * (Path2D) e cada troca de cores só repinta. O município sob o cursor é achado pela
 * geometria (ponto dentro do polígono); ele e o selecionado ganham um contorno num SVG
 * leve por cima do canvas.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import type { Contornos } from "../api/tipos";
import { useSemMovimento } from "../util/ganchos";

const FERNANDO_DE_NORONHA = 2605459;
/** Preenchimento dos municípios sem dado: hachura, para não parecer o valor mais baixo da escala. */
export const SEM_DADO = "sem-dado";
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

/** Município projetado: o caminho SVG, os anéis (para o teste de ponto) e a caixa que os contém. */
interface Desenhado {
  codigo: number;
  d: string;
  aneis: Float32Array[];
  caixa: [number, number, number, number];
}

function projetarFeicao(f: Feicao, projetar: (p: Ponto) => Ponto): Desenhado {
  let d = "";
  const lista: Float32Array[] = [];
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const anel of aneis(f)) {
    const plano = new Float32Array(anel.length * 2);
    anel.forEach((p, i) => {
      const [x, y] = projetar(p);
      plano[2 * i] = x;
      plano[2 * i + 1] = y;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      d += `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
    });
    d += "Z";
    lista.push(plano);
  }
  return { codigo: f.properties.codigo, d, aneis: lista, caixa: [x0, y0, x1, y1] };
}

/** Ponto dentro do município pela regra par-ímpar (cobre buracos e partes separadas). */
function contem(m: Desenhado, x: number, y: number): boolean {
  const [x0, y0, x1, y1] = m.caixa;
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  let dentro = false;
  for (const a of m.aneis) {
    for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
      const [xi, yi, xj, yj] = [a[i]!, a[i + 1]!, a[j]!, a[j + 1]!];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
    }
  }
  return dentro;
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

/** Cor de uma variável CSS ("var(--luz-1)") no elemento; outras cores passam direto. */
function resolver(cor: string, el: Element): string {
  const m = /^var\((--[\w-]+)\)$/.exec(cor);
  return m ? getComputedStyle(el).getPropertyValue(m[1]!).trim() : cor;
}

/** Hachura dos municípios sem dado, em diagonal, para não parecer o valor mais baixo. */
function hachura(ctx: CanvasRenderingContext2D, escala: number): CanvasPattern | string {
  const reserva = "rgba(255,255,255,.08)";
  const lado = Math.max(4, Math.round(6 * escala));
  const ladrilho = document.createElement("canvas");
  ladrilho.width = ladrilho.height = lado;
  const c = ladrilho.getContext("2d");
  if (!c) return reserva;
  c.fillStyle = "rgba(255,255,255,.05)";
  c.fillRect(0, 0, lado, lado);
  c.strokeStyle = "rgba(255,255,255,.22)";
  c.lineWidth = 1.4 * escala;
  c.beginPath();
  for (const d of [-lado, 0, lado]) {
    c.moveTo(d, lado);
    c.lineTo(d + lado, 0);
  }
  c.stroke();
  const padrao = ctx.createPattern(ladrilho, "repeat");
  // O padrão segue a escala do contexto; volta ao tamanho do ladrilho em pixels.
  padrao?.setTransform(new DOMMatrix().scale(1 / escala));
  return padrao ?? reserva;
}

export function Mapa({ contornos, corDe, selecionado, aoSelecionar, aoPassar, rotulo, legenda }: PropsMapa) {
  const semMovimento = useSemMovimento();
  const [aceso, setAceso] = useState(semMovimento);
  const [sobre, setSobre] = useState<number | null>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const [larguraNaTela, setLarguraNaTela] = useState(0);

  const desenho = useMemo(() => {
    const principais = contornos.features.filter((f) => f.properties.codigo !== FERNANDO_DE_NORONHA);
    const ilha = contornos.features.find((f) => f.properties.codigo === FERNANDO_DE_NORONHA);
    const [x0, y0, x1, y1] = limites(principais);
    const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
    const altura = Math.round((LARGURA * (y1 - y0)) / ((x1 - x0) * k)) + 12;
    const projetar = criarProjecao(principais, LARGURA, altura, 6);
    const municipios = principais.map((f) => projetarFeicao(f, projetar));
    const ilhaDesenho = ilha ? projetarFeicao(ilha, criarProjecao([ilha], 52, 38, 6)) : null;
    return { altura, municipios, porCodigo: new Map(municipios.map((m) => [m.codigo, m])), ilha: ilhaDesenho };
  }, [contornos]);
  // Path2D não existe fora do navegador (nos testes): sem ele, o canvas fica em branco.
  const caminhos = useMemo(() => (typeof Path2D === "undefined" ? [] : desenho.municipios.map((m) => new Path2D(m.d))), [desenho]);

  // A chave junta as cores: o canvas só é repintado quando elas mudam.
  const cores = desenho.municipios.map((m) => corDe(m.codigo));
  const chaveCores = cores.join("|");

  useLayoutEffect(() => {
    const el = tela.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observador = new ResizeObserver(([e]) => setLarguraNaTela(e!.contentRect.width));
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    const el = tela.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx || !larguraNaTela) return;
    const densidade = window.devicePixelRatio || 1;
    const escala = (larguraNaTela * densidade) / LARGURA;
    el.width = Math.round(larguraNaTela * densidade);
    el.height = Math.round(desenho.altura * escala);
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    ctx.clearRect(0, 0, LARGURA, desenho.altura);
    const resolvidas = new Map<string, string | CanvasPattern>();
    const estilo = (cor: string) => {
      if (!resolvidas.has(cor)) resolvidas.set(cor, cor === SEM_DADO ? hachura(ctx, escala) : resolver(cor, el));
      return resolvidas.get(cor)!;
    };
    caminhos.forEach((caminho, i) => {
      ctx.fillStyle = estilo(cores[i]!);
      ctx.fill(caminho, "evenodd");
    });
    ctx.strokeStyle = resolver("var(--noite)", el);
    ctx.lineWidth = 0.7;
    ctx.lineJoin = "round";
    for (const caminho of caminhos) ctx.stroke(caminho);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `cores` muda junto com `chaveCores`
  }, [caminhos, chaveCores, larguraNaTela, desenho.altura]);

  useEffect(() => {
    if (semMovimento) return;
    const quadro = requestAnimationFrame(() => requestAnimationFrame(() => setAceso(true)));
    return () => cancelAnimationFrame(quadro);
  }, [semMovimento]);

  const municipioEm = (e: React.MouseEvent<SVGSVGElement>): number | null => {
    const caixa = e.currentTarget.getBoundingClientRect();
    const escala = LARGURA / caixa.width;
    const x = (e.clientX - caixa.left) * escala;
    const y = (e.clientY - caixa.top) * escala;
    // O selecionado primeiro: ele fica por cima dos vizinhos.
    const ordem =
      selecionado !== null && desenho.porCodigo.has(selecionado) ? [desenho.porCodigo.get(selecionado)!, ...desenho.municipios] : desenho.municipios;
    return ordem.find((m) => contem(m, x, y))?.codigo ?? null;
  };

  const destacados = [sobre, selecionado].filter((c, i, a): c is number => c !== null && a.indexOf(c) === i && desenho.porCodigo.has(c));
  // No contorno em SVG, o sem dado vira um cinza translúcido (a hachura é do canvas).
  const corNoSvg = (codigo: number) => (corDe(codigo) === SEM_DADO ? "rgba(255,255,255,.08)" : corDe(codigo));

  return (
    <>
      <div className="mapa-caixa">
        {/* O mapa acende de leste para oeste, como o sol nascendo pelo litoral. */}
        <div className={`mapa camada ${aceso ? "" : "oculto"}`} style={{ aspectRatio: `${LARGURA} / ${desenho.altura}` }}>
          <canvas ref={tela} role="img" aria-label={rotulo} />
          <svg
            viewBox={`0 0 ${LARGURA} ${desenho.altura}`}
            aria-hidden="true"
            style={{ cursor: sobre !== null ? "pointer" : undefined }}
            onMouseMove={(e) => {
              const codigo = municipioEm(e);
              setSobre(codigo);
              aoPassar(codigo, codigo !== null ? e : undefined);
            }}
            onMouseLeave={() => {
              setSobre(null);
              aoPassar(null);
            }}
            onClick={(e) => {
              const codigo = municipioEm(e);
              if (codigo !== null) aoSelecionar(codigo);
            }}
          >
            {destacados.map((codigo) => (
              <path
                key={codigo}
                className={codigo === selecionado ? "selecionado" : "sobre"}
                d={desenho.porCodigo.get(codigo)!.d}
                style={{ fill: corNoSvg(codigo) }}
              />
            ))}
          </svg>
        </div>
      </div>
      <div className="mapa-rodape">
        {legenda}
        {desenho.ilha && (
          <button className="ilha" onClick={() => aoSelecionar(desenho.ilha!.codigo)} aria-label="Fernando de Noronha">
            <svg width="52" height="38" viewBox="0 0 52 38" aria-hidden="true">
              <path d={desenho.ilha.d} style={{ fill: corNoSvg(desenho.ilha.codigo), stroke: "var(--noite)" }} />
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
