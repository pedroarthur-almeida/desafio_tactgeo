/**
 * Dados da ficha do município: a ficha da API, a linha dele na tabela da UF (com os
 * alertas do Onde agir) e as séries de IDEB do município, da UF e do Brasil.
 */

import { useMemo } from "react";

import { useFicha } from "../api/consultas";
import type { Etapa, FichaMunicipio, Rede } from "../api/tipos";
import type { Filtros } from "../filtros";
import { useOndeAgir } from "./useOndeAgir";

export interface PontoDaEvolucao {
  ano: number;
  municipio: number | null;
  uf: number | null;
  brasil: number | null;
}

/**
 * Série de IDEB de uma etapa e rede para o município, a UF e o Brasil. Quando a fonte não
 * publica a rede pública da UF (ensino médio), usa a rede estadual, como a Visão geral.
 */
export function evolucao(ficha: FichaMunicipio, etapa: Etapa, rede: Rede): { pontos: PontoDaEvolucao[]; redeUf: Rede } {
  const doMunicipio = new Map(ficha.series.ideb.filter((s) => s.etapa === etapa && s.rede === rede && s.ideb !== null).map((s) => [s.ano, s.ideb]));
  const referencia = (abrangencia: "UF" | "BRASIL", r: Rede) =>
    new Map(ficha.series.ideb_referencia.filter((s) => s.abrangencia === abrangencia && s.etapa === etapa && s.rede === r).map((s) => [s.ano, s.ideb]));
  let redeUf = rede;
  let daUf = referencia("UF", rede);
  if (daUf.size === 0 && rede === "PUBLICA") {
    redeUf = "ESTADUAL";
    daUf = referencia("UF", "ESTADUAL");
  }
  const doBrasil = referencia("BRASIL", rede);
  const anos = [...new Set([...doMunicipio.keys(), ...daUf.keys(), ...doBrasil.keys()])].sort((a, b) => a - b);
  return {
    pontos: anos.map((ano) => ({ ano, municipio: doMunicipio.get(ano) ?? null, uf: daUf.get(ano) ?? null, brasil: doBrasil.get(ano) ?? null })),
    redeUf,
  };
}

/** Posição pelo IDEB entre os municípios da UF, com empate dividindo a posição. */
export function posicaoNaUf(idebs: number[], ideb: number): number {
  return idebs.filter((v) => v > ideb).length + 1;
}

export function useFichaMunicipio(codigo: number, filtros: Filtros) {
  const ficha = useFicha(codigo);
  const uf = ficha.data?.municipio.uf ?? null;
  const onde = useOndeAgir({ ...filtros, uf }, uf !== null);
  const linha = useMemo(() => onde.alertas.find((a) => a.municipio.municipio === codigo) ?? null, [onde.alertas, codigo]);
  return {
    carregandoFicha: !ficha.data,
    // A tabela da UF pode demorar mais; a ficha aparece antes e completa quando ela chega.
    carregandoTabela: uf !== null && onde.carregando,
    erro: ficha.error,
    ficha: ficha.data,
    linha,
    linhasDaUf: onde.linhas,
  };
}
