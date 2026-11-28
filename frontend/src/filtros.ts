/**
 * Filtros globais (recorte, etapa, rede e edição) guardados no endereço da página,
 * para que qualquer visão possa ser compartilhada por link.
 */

import { useCallback } from "react";
import { useSearchParams } from "react-router";

import type { Etapa, Rede } from "./api/tipos";

export const ETAPAS: { valor: Etapa; rotulo: string }[] = [
  { valor: "AI", rotulo: "Anos iniciais" },
  { valor: "AF", rotulo: "Anos finais" },
  { valor: "EM", rotulo: "Ensino médio" },
];

export const REDES: { valor: Rede; rotulo: string }[] = [
  { valor: "PUBLICA", rotulo: "Pública" },
  { valor: "MUNICIPAL", rotulo: "Municipal" },
  { valor: "ESTADUAL", rotulo: "Estadual" },
];

export const EDICOES = Array.from({ length: 11 }, (_, i) => 2025 - i * 2);

const PADRAO = { uf: "PE", etapa: "AI" as Etapa, rede: "PUBLICA" as Rede, ano: 2025 };

export interface Filtros {
  /** Sigla da UF; null = Brasil. */
  uf: string | null;
  etapa: Etapa;
  rede: Rede;
  ano: number;
}

function valido<T extends string>(valor: string | null, opcoes: { valor: T }[], padrao: T): T {
  return opcoes.some((o) => o.valor === valor) ? (valor as T) : padrao;
}

export function useFiltros(): [Filtros, (mudancas: Partial<Filtros>) => void] {
  const [busca, setBusca] = useSearchParams();

  const ufBruta = busca.get("uf");
  const ano = Number(busca.get("ano"));
  const filtros: Filtros = {
    uf: ufBruta === "BR" ? null : /^[A-Za-z]{2}$/.test(ufBruta ?? "") ? ufBruta!.toUpperCase() : PADRAO.uf,
    etapa: valido(busca.get("etapa"), ETAPAS, PADRAO.etapa),
    rede: valido(busca.get("rede"), REDES, PADRAO.rede),
    ano: EDICOES.includes(ano) ? ano : PADRAO.ano,
  };

  const mudar = useCallback(
    (mudancas: Partial<Filtros>) => {
      setBusca((atual) => {
        const proxima = new URLSearchParams(atual);
        for (const [chave, valor] of Object.entries(mudancas)) {
          proxima.set(chave, chave === "uf" && valor === null ? "BR" : String(valor));
        }
        return proxima;
      });
    },
    [setBusca],
  );

  return [filtros, mudar];
}
