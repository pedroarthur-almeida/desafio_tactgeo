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

/** Primeira edição com IDEB do ensino médio por município (antes, o INEP só publica por UF). */
export const PRIMEIRA_EDICAO_EM_POR_MUNICIPIO = 2017;

export type MotivoSemDados = "ensino-medio-antes-de-2017" | "rede-sem-a-etapa" | "nao-divulgado";

/** Por que o recorte não tem nenhum município com IDEB na etapa, rede e edição escolhidas. */
export function motivoSemDados(etapa: Etapa, rede: Rede, ano: number, s: SituacaoDaCobertura): MotivoSemDados {
  if (etapa === "EM" && ano < PRIMEIRA_EDICAO_EM_POR_MUNICIPIO) return "ensino-medio-antes-de-2017";
  if (rede !== "PUBLICA" && s.publica > 0) return "rede-sem-a-etapa";
  return "nao-divulgado";
}
