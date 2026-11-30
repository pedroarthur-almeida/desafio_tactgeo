/**
 * Filtros globais (recorte, etapa, rede e edição) guardados no endereço da página,
 * para que qualquer visão possa ser compartilhada por link.
 */

import { useCallback } from "react";
import { useSearchParams } from "react-router";

import type { Etapa, Rede } from "./api/tipos";

export const ETAPAS: { valor: Etapa; rotulo: string; descricao: string }[] = [
  { valor: "AI", rotulo: "Anos iniciais", descricao: "1º ao 5º ano do fundamental" },
  { valor: "AF", rotulo: "Anos finais", descricao: "6º ao 9º ano do fundamental" },
  { valor: "EM", rotulo: "Ensino médio", descricao: "1ª à 3ª série" },
];

export const REDES: { valor: Rede; rotulo: string; descricao: string }[] = [
  { valor: "PUBLICA", rotulo: "Pública", descricao: "Municipal, estadual e federal juntas" },
  { valor: "MUNICIPAL", rotulo: "Municipal", descricao: "Escolas das prefeituras" },
  { valor: "ESTADUAL", rotulo: "Estadual", descricao: "Escolas do governo do estado" },
];

/** O que cada filtro escolhe, mostrado no topo da lista aberta. */
export const AJUDA_DOS_FILTROS = {
  territorio: "O estado analisado, ou o Brasil inteiro",
  etapa: "A fase da educação básica avaliada pelo IDEB",
  rede: "Quem mantém as escolas",
  edicao: "O IDEB sai a cada dois anos; as edições recentes têm mais fontes para cruzar",
};

export const EDICOES = Array.from({ length: 11 }, (_, i) => 2025 - i * 2);

/**
 * O que cada edição permite analisar. O número de municípios com IDEB muda pouco entre as
 * edições; o que muda são as fontes: o Censo Escolar carregado começa em 2021, a comparação
 * de matrículas em 2022 e o IDEB do ensino médio por município em 2017.
 */
export function descricaoDaEdicao(ano: number): string {
  if (ano === EDICOES[0]) return "A mais recente; todas as análises";
  if (ano >= 2023) return "Todas as análises";
  if (ano === 2021) return "Afetada pela pandemia; sem a comparação de matrículas";
  if (ano >= 2017) return "Sem Censo Escolar: sem internet e matrículas";
  return "Sem Censo Escolar; ensino médio só por estado";
}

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
