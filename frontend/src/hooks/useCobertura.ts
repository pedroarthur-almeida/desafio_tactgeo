/**
 * Cobertura do IDEB no recorte: quantos municípios têm resultado na etapa e rede
 * escolhidas. Cada rede oferece etapas diferentes conforme o estado, e um recorte com
 * poucos municípios não sustenta análises de distribuição (percentis, correlação).
 */

import { useCobertura as useConsulta } from "../api/consultas";
import type { Cobertura, Etapa, Rede } from "../api/tipos";
import type { Filtros } from "../filtros";

/** Mínimo de municípios para percentis, correlações e o esperado na UF (o mesmo da API). */
export const MINIMO_MUNICIPIOS = 10;

export interface SituacaoDaCobertura {
  municipios: number;
  total: number;
  /** Municípios suficientes para análises de distribuição. */
  suficiente: boolean;
  /** Faltam municípios o bastante para valer um aviso (menos de 90% do recorte). */
  incompleta: boolean;
  /** Municípios com IDEB na rede pública, para sugerir a troca. */
  publica: number;
}

export function situacao(c: Cobertura, etapa: Etapa, rede: Rede): SituacaoDaCobertura {
  const de = (r: Rede) => c.combinacoes.find((x) => x.etapa === etapa && x.rede === r)?.municipios ?? 0;
  const municipios = de(rede);
  const total = c.total_municipios;
  return {
    municipios,
    total,
    suficiente: municipios >= MINIMO_MUNICIPIOS,
    incompleta: municipios < MINIMO_MUNICIPIOS || municipios < 0.9 * total,
    publica: de("PUBLICA"),
  };
}

export function useSituacaoDaCobertura(filtros: Filtros): SituacaoDaCobertura | null {
  const c = useConsulta(filtros);
  return c.data ? situacao(c.data, filtros.etapa, filtros.rede) : null;
}
