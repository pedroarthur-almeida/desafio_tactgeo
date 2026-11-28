/** Dados da aba Onde agir: cruza resultado abaixo do esperado com falta de internet na escola. */

import { useMemo } from "react";

import { useTabela } from "../api/consultas";
import type { LinhaMunicipio } from "../api/tipos";
import type { Filtros } from "../filtros";

/** Abaixo do esperado: mesma régua do mapa (0,3 ponto de IDEB abaixo de municípios de mesma riqueza). */
export const ABAIXO_DO_ESPERADO = -0.3;
/** Falta de internet relevante: metade ou mais dos alunos da rede em escolas sem internet. */
export const SEM_INTERNET_RELEVANTE = 0.5;

export function percentualSemInternet(l: LinhaMunicipio): number | null {
  return l.alunos ? (l.alunos_sem_internet ?? 0) / l.alunos : null;
}

export function classificar(linhas: LinhaMunicipio[]) {
  const comDados = linhas.filter((l) => l.diferenca_do_esperado_na_uf !== null && percentualSemInternet(l) !== null);
  const prioritarios = comDados
    .filter((l) => l.diferenca_do_esperado_na_uf! <= ABAIXO_DO_ESPERADO && percentualSemInternet(l)! >= SEM_INTERNET_RELEVANTE)
    .sort((a, b) => (b.alunos_sem_internet ?? 0) - (a.alunos_sem_internet ?? 0));
  const referencias = linhas
    .filter((l) => (l.diferenca_do_esperado_na_uf ?? 0) > 0)
    .sort((a, b) => b.diferenca_do_esperado_na_uf! - a.diferenca_do_esperado_na_uf!)
    .slice(0, 10);
  return {
    comDados,
    prioritarios,
    alunosPrioritarios: prioritarios.reduce((s, l) => s + (l.alunos ?? 0), 0),
    semInternetPrioritarios: prioritarios.reduce((s, l) => s + (l.alunos_sem_internet ?? 0), 0),
    semInternetTotal: linhas.reduce((s, l) => s + (l.alunos_sem_internet ?? 0), 0),
    referencias,
  };
}

export function useOndeAgir(filtros: Filtros) {
  const tabela = useTabela(filtros);
  const linhas = useMemo(() => tabela.data?.municipios ?? [], [tabela.data]);
  const dados = useMemo(() => classificar(linhas), [linhas]);
  return { carregando: !tabela.data, erro: tabela.error, linhas, ...dados };
}
