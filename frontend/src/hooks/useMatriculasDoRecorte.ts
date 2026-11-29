/**
 * Matrículas do recorte, na aba Condições: como mudaram desde o primeiro Censo Escolar da
 * série, por etapa e por rede.
 */

import { useMemo } from "react";

import { useMatriculas } from "../api/consultas";
import type { EvolucaoMatriculas, PontoMatriculas } from "../api/tipos";
import type { Filtros } from "../filtros";

export type ChaveEtapa = "infantil" | "fundamental" | "medio" | "eja";

/**
 * Etapas que não se sobrepõem. A educação profissional fica de fora: o técnico integrado
 * ao médio é contado nas duas, e somá-la contaria o mesmo aluno duas vezes.
 */
export const ETAPAS_DO_CENSO: { chave: ChaveEtapa; rotulo: string; curto: string; regular: boolean }[] = [
  { chave: "infantil", rotulo: "a educação infantil", curto: "Infantil", regular: true },
  { chave: "fundamental", rotulo: "o ensino fundamental", curto: "Fundamental", regular: true },
  { chave: "medio", rotulo: "o ensino médio", curto: "Médio", regular: true },
  { chave: "eja", rotulo: "a EJA", curto: "EJA", regular: false },
];

export interface DegrauDaCascata {
  chave: ChaveEtapa;
  rotulo: string;
  curto: string;
  regular: boolean;
  inicial: number;
  delta: number;
  /** Variação percentual da etapa. */
  percentual: number | null;
  /** Variação acumulada antes e depois deste degrau. */
  de: number;
  ate: number;
}

const variacao = (final: number, inicial: number) => (inicial ? (100 * (final - inicial)) / inicial : null);
const total = (p: PontoMatriculas) => ETAPAS_DO_CENSO.reduce((s, e) => s + p[e.chave], 0);
const regular = (p: PontoMatriculas) => p.infantil + p.fundamental + p.medio;

/** Cascata: cada etapa soma ou subtrai matrículas, do primeiro ao último ano. */
export function cascata(inicio: PontoMatriculas, fim: PontoMatriculas): DegrauDaCascata[] {
  let acumulado = 0;
  return ETAPAS_DO_CENSO.map((e) => {
    const delta = fim[e.chave] - inicio[e.chave];
    const degrau = { ...e, inicial: inicio[e.chave], delta, percentual: variacao(fim[e.chave], inicio[e.chave]), de: acumulado, ate: acumulado + delta };
    acumulado += delta;
    return degrau;
  });
}

export function resumirMatriculas(dados: EvolucaoMatriculas) {
  const inicio = dados.serie[0]!;
  const fim = dados.serie[dados.serie.length - 1]!;
  const degraus = cascata(inicio, fim);
  const regularInicial = regular(inicio);
  const regularFinal = regular(fim);
  return {
    inicio,
    fim,
    degraus,
    totalInicial: total(inicio),
    totalFinal: total(fim),
    variacaoTotal: variacao(total(fim), total(inicio)),
    deltaRegular: regularFinal - regularInicial,
    variacaoRegular: variacao(regularFinal, regularInicial),
    variacaoPublica: variacao(fim.regular_publica, inicio.regular_publica),
    variacaoPrivada: variacao(fim.regular_privada, inicio.regular_privada),
    participacaoPrivada: [inicio, fim].map((p) => (100 * p.regular_privada) / (p.regular_publica + p.regular_privada || 1)) as [number, number],
    brasilPublica: variacao(dados.brasil.at(-1)!.regular_publica, dados.brasil[0]!.regular_publica),
    brasilPrivada: variacao(dados.brasil.at(-1)!.regular_privada, dados.brasil[0]!.regular_privada),
  };
}

export type ResumoMatriculas = ReturnType<typeof resumirMatriculas>;

export function useMatriculasDoRecorte(filtros: Filtros) {
  const matriculas = useMatriculas(filtros);
  const resumo = useMemo(() => (matriculas.data && matriculas.data.serie.length > 1 ? resumirMatriculas(matriculas.data) : null), [matriculas.data]);
  return { carregando: !matriculas.data, erro: matriculas.error, dados: matriculas.data, resumo };
}
