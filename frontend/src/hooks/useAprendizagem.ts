/** Dados e cálculos da aba Aprendizagem: o que pesa no IDEB e a passagem para os anos finais. */

import { useMemo } from "react";

import { useTabela, useTrajetoria } from "../api/consultas";
import type { LinhaMunicipio, LinhaTrajetoria, Trajetoria } from "../api/tipos";
import type { Filtros } from "../filtros";
import { percentil } from "../util/formato";
import { MINIMO_MUNICIPIOS } from "./useCobertura";

/**
 * Parcela da variação do IDEB entre municípios que vem da nota e da aprovação.
 * Como IDEB = nota × rendimento, ln(IDEB) = ln(nota) + ln(rendimento); a covariância é
 * dividida igualmente entre os dois componentes.
 */
export function pesoDosComponentes(linhas: LinhaMunicipio[]): { nota: number; aprovacao: number } | null {
  const validas = linhas.filter((l) => (l.nota_media ?? 0) > 0 && (l.rendimento ?? 0) > 0);
  // Variância com poucos municípios não sustenta a divisão entre nota e aprovação.
  if (validas.length < MINIMO_MUNICIPIOS) return null;
  const n = validas.map((l) => Math.log(l.nota_media!));
  const r = validas.map((l) => Math.log(l.rendimento!));
  const media = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const [mn, mr] = [media(n), media(r)];
  let vn = 0;
  let vr = 0;
  let cov = 0;
  for (let i = 0; i < validas.length; i++) {
    vn += (n[i]! - mn) ** 2;
    vr += (r[i]! - mr) ** 2;
    cov += (n[i]! - mn) * (r[i]! - mr);
  }
  const total = vn + vr + 2 * cov;
  if (total <= 0) return null;
  return { nota: (vn + cov) / total, aprovacao: (vr + cov) / total };
}

/** Diferença de posição dos anos iniciais para os finais na edição da linha. */
export function diferencaNoAno(l: LinhaTrajetoria): number {
  return l.diferencas[String(l.ano)] ?? l.posicao_anos_finais - l.posicao_anos_iniciais;
}

/**
 * A trajetória vista da edição escolhida: a diferença daquele ano e a perda recorrente nas
 * últimas edições até ele, com as mesmas regras da API (que calcula só para a mais recente).
 */
export function trajetoriaNaEdicao(dados: Trajetoria, ano: number): LinhaTrajetoria[] {
  const { perda_relevante, minimo_de_perdas, edicoes } = dados.parametros;
  const anos = [...new Set(dados.municipios.flatMap((l) => Object.keys(l.diferencas).map(Number)))].filter((a) => a <= ano).sort((a, b) => a - b);
  const recentes = anos.slice(-edicoes.length);
  return dados.municipios.flatMap((l) => {
    if (l.diferencas[String(ano)] === undefined) return [];
    const nasRecentes = recentes.map((a) => l.diferencas[String(a)]).filter((v): v is number => v !== undefined);
    const vezes = nasRecentes.filter((v) => v <= -perda_relevante).length;
    return [{ ...l, ano, perdas_recentes: vezes, edicoes_recentes: nasRecentes.length, recorrente: vezes >= minimo_de_perdas }];
  });
}

export interface ResumoTrajetoria {
  linhas: LinhaTrajetoria[];
  ano: number | null;
  medianaDaDiferenca: number | null;
  perdem: LinhaTrajetoria[];
  ganham: LinhaTrajetoria[];
  recorrentes: LinhaTrajetoria[];
}

export function resumirTrajetoria(linhas: LinhaTrajetoria[], perdaRelevante: number): ResumoTrajetoria {
  const ano = linhas.length ? Math.max(...linhas.map((l) => l.ano)) : null;
  const doAno = linhas.filter((l) => l.ano === ano);
  const diferencas = doAno.map(diferencaNoAno);
  return {
    linhas: doAno,
    ano,
    medianaDaDiferenca: diferencas.length ? percentil(diferencas, 0.5) : null,
    perdem: doAno.filter((l) => diferencaNoAno(l) <= -perdaRelevante),
    ganham: doAno.filter((l) => diferencaNoAno(l) >= perdaRelevante),
    recorrentes: linhas.filter((l) => l.recorrente),
  };
}

export function useAprendizagem(filtros: Filtros) {
  const tabela = useTabela(filtros);
  const trajetoria = useTrajetoria(filtros);
  const linhas = useMemo(() => tabela.data?.municipios ?? [], [tabela.data]);
  const peso = useMemo(() => pesoDosComponentes(linhas), [linhas]);
  const aprovaSemAprender = useMemo(() => linhas.filter((l) => l.aprova_sem_aprender).sort((a, b) => (a.nota_media ?? 0) - (b.nota_media ?? 0)), [linhas]);
  const resumo = useMemo(
    () => resumirTrajetoria(trajetoria.data ? trajetoriaNaEdicao(trajetoria.data, filtros.ano) : [], trajetoria.data?.parametros.perda_relevante ?? 20),
    [trajetoria.data, filtros.ano],
  );
  return {
    carregando: !tabela.data || !trajetoria.data,
    erro: tabela.error ?? trajetoria.error,
    tabela: tabela.data,
    trajetoria: trajetoria.data,
    linhas,
    peso,
    aprovaSemAprender,
    resumo,
  };
}
