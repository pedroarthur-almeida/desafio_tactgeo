/**
 * Dados da aba Demografia e escola: como as matrículas mudaram desde o primeiro Censo
 * Escolar da série, por etapa, por rede e por porte do município.
 */

import { useMemo } from "react";

import { useMatriculas, useTabela } from "../api/consultas";
import type { EvolucaoMatriculas, PontoMatriculas, Porte } from "../api/tipos";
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

/** Série com base 100 no primeiro ano. */
export function base100(valores: number[]): number[] {
  const base = valores[0];
  return valores.map((v) => (base ? (100 * v) / base : NaN));
}

export interface PorteComSaldo extends Porte {
  /** Variações em pontos percentuais do total do ensino regular do porte no primeiro ano. */
  contribuicaoPublica: number;
  contribuicaoPrivada: number;
  saldo: number;
}

/**
 * Por porte, quanto cada rede contribuiu para a variação do total do ensino regular.
 * Assim as duas barras ficam na mesma escala e a soma delas é o saldo.
 */
export function saldoPorPorte(portes: Porte[]): PorteComSaldo[] {
  return portes.map((p) => {
    const base = p.publica_inicial + p.privada_inicial;
    const contribuicaoPublica = base ? (100 * (p.publica_final - p.publica_inicial)) / base : 0;
    const contribuicaoPrivada = base ? (100 * (p.privada_final - p.privada_inicial)) / base : 0;
    return { ...p, contribuicaoPublica, contribuicaoPrivada, saldo: contribuicaoPublica + contribuicaoPrivada };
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
    portes: saldoPorPorte(dados.portes),
  };
}

export type ResumoMatriculas = ReturnType<typeof resumirMatriculas>;

export function useDemografia(filtros: Filtros) {
  const matriculas = useMatriculas(filtros);
  const tabela = useTabela(filtros);
  const resumo = useMemo(() => (matriculas.data && matriculas.data.serie.length > 1 ? resumirMatriculas(matriculas.data) : null), [matriculas.data]);
  return {
    // A tabela só alimenta o painel do município: a página não espera por ela.
    carregando: !matriculas.data,
    erro: matriculas.error ?? tabela.error,
    dados: matriculas.data,
    linhas: tabela.data?.municipios ?? [],
    resumo,
  };
}
