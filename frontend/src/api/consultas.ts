/** Consultas à API com cache (TanStack Query). Os dados só mudam quando o ETL roda. */

import { useQuery } from "@tanstack/react-query";

import type { Filtros } from "../filtros";
import { buscar } from "./cliente";
import type {
  Cobertura,
  Contornos,
  Desigualdade,
  EvolucaoMatriculas,
  FichaMunicipio,
  IdebOficial,
  Paginado,
  Resumo,
  TabelaMunicipios,
  Trajetoria,
  UF,
} from "./tipos";

export function useUfs() {
  return useQuery({
    queryKey: ["ufs"],
    // O endpoint de UFs devolve a lista inteira, sem paginação (são só 27).
    queryFn: ({ signal }) => buscar<UF[]>("ufs/", {}, signal),
    staleTime: Infinity,
  });
}

/** Com `ano` (a edição do IDEB), Censo, população e PIB são os desse ano ou do anterior mais próximo. */
export function useResumo(uf: string | null, ano?: number) {
  return useQuery({
    queryKey: ["resumo", uf, ano ?? null],
    queryFn: ({ signal }) => buscar<Resumo>("indicadores/resumo/", { uf, ano }, signal),
  });
}

export function useTabela({ uf, etapa, rede, ano }: Filtros, ativo = true) {
  return useQuery({
    enabled: ativo,
    queryKey: ["tabela", uf, etapa, rede, ano],
    queryFn: ({ signal }) => buscar<TabelaMunicipios>("indicadores/municipios/", { uf, etapa, rede, ano }, signal),
  });
}

export function useDesigualdade({ uf, etapa, rede }: Filtros) {
  return useQuery({
    queryKey: ["desigualdade", uf, etapa, rede],
    queryFn: ({ signal }) => buscar<Desigualdade>("indicadores/desigualdade/", { uf, etapa, rede }, signal),
  });
}

/**
 * IDEB oficial do Brasil e das UFs na edição escolhida e na anterior. Quando a fonte
 * não publica a rede pública da etapa (ensino médio por UF), usa a rede estadual.
 */
export function useIdebOficial({ etapa, rede, ano }: Filtros) {
  return useQuery({
    queryKey: ["ideb-oficial", etapa, rede, ano],
    queryFn: async ({ signal }) => {
      const consultar = (r: string) =>
        buscar<Paginado<IdebOficial>>(
          "ideb/oficial/",
          { etapa, rede: r, ano_min: ano - 2, ano_max: ano, por_pagina: 500 },
          signal,
        );
      let dados = await consultar(rede);
      const temUfs = dados.resultados.some((l) => l.abrangencia === "UF" && l.ideb !== null);
      if (!temUfs && rede === "PUBLICA") dados = await consultar("ESTADUAL");
      return dados.resultados;
    },
  });
}

export function useContornos(uf: string | null) {
  return useQuery({
    queryKey: ["contornos", uf],
    queryFn: ({ signal }) => buscar<Contornos>("municipios/contornos/", { uf }, signal),
    staleTime: Infinity,
  });
}

export function useTrajetoria({ uf, rede }: Filtros, ativo = true) {
  return useQuery({
    enabled: ativo,
    queryKey: ["trajetoria", uf, rede],
    queryFn: ({ signal }) => buscar<Trajetoria>("indicadores/trajetoria/", { uf, rede }, signal),
  });
}

export function useMatriculas({ uf, ano }: Filtros) {
  return useQuery({
    queryKey: ["matriculas", uf, ano],
    queryFn: ({ signal }) => buscar<EvolucaoMatriculas>("indicadores/matriculas/", { uf, ano }, signal),
  });
}

export function useFicha(codigo: number) {
  return useQuery({
    queryKey: ["ficha", codigo],
    queryFn: ({ signal }) => buscar<FichaMunicipio>(`indicadores/municipios/${codigo}/`, {}, signal),
    enabled: Number.isInteger(codigo) && codigo > 0,
  });
}

export function useCobertura({ uf, ano }: Pick<Filtros, "uf" | "ano">) {
  return useQuery({
    queryKey: ["cobertura", uf, ano],
    queryFn: ({ signal }) => buscar<Cobertura>("indicadores/cobertura/", { uf, ano }, signal),
  });
}
