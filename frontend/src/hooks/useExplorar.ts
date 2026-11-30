/**
 * Dados da aba Explorar: a tabela por município com busca, filtros rápidos, ordenação
 * por qualquer coluna e exportação em CSV. A lógica fica aqui para ser testada.
 */

import { useMemo } from "react";

import type { LinhaMunicipio } from "../api/tipos";
import type { Filtros } from "../filtros";
import { comSinal, numero } from "../util/formato";
import { useOndeAgir } from "./useOndeAgir";

export interface LinhaExplorar extends LinhaMunicipio {
  alertas: number;
}

export type Barra = "escala" | "divergente" | null;

export interface Coluna {
  chave: string;
  rotulo: string;
  unidade: string;
  /** Explicação curta, mostrada ao passar o mouse no título. */
  dica: string;
  valor: (l: LinhaExplorar) => number | null;
  formato: (v: number) => string;
  barra: Barra;
}

const pct = (parte: number | null, total: number | null) => (parte !== null && total ? (100 * parte) / total : null);

export const COLUNAS: Coluna[] = [
  {
    chave: "ideb",
    rotulo: "IDEB",
    unidade: "",
    dica: "IDEB do município na edição escolhida",
    valor: (l) => l.ideb,
    formato: (v) => numero(v, 1),
    barra: null,
  },
  {
    chave: "variacao",
    rotulo: "Variação",
    unidade: "desde a edição anterior",
    dica: "Diferença de IDEB para a edição anterior",
    valor: (l) => l.variacao,
    formato: (v) => comSinal(v),
    barra: "divergente",
  },
  {
    chave: "nota",
    rotulo: "Nota SAEB",
    unidade: "padronizada",
    dica: "Nota média padronizada de português e matemática (0 a 10)",
    valor: (l) => l.nota_media,
    formato: (v) => numero(v, 2),
    barra: null,
  },
  {
    chave: "aprovacao",
    rotulo: "Aprovação",
    unidade: "%",
    dica: "Indicador de rendimento (taxa de aprovação) do IDEB",
    valor: (l) => (l.rendimento !== null ? l.rendimento * 100 : null),
    formato: (v) => numero(v, 1),
    barra: null,
  },
  {
    chave: "esperado",
    rotulo: "Vs. mesma riqueza",
    unidade: "pontos de IDEB",
    dica: "Diferença para o IDEB de municípios de mesma riqueza na UF",
    valor: (l) => l.diferenca_do_esperado_na_uf,
    formato: (v) => comSinal(v),
    barra: "divergente",
  },
  {
    chave: "alunos",
    rotulo: "Alunos",
    unidade: "da rede",
    dica: "Matrículas da rede escolhida no Censo Escolar",
    valor: (l) => l.alunos,
    formato: (v) => numero(v),
    barra: null,
  },
  {
    chave: "internet",
    rotulo: "Sem internet",
    unidade: "% dos alunos",
    dica: "Alunos da rede em escolas sem internet para os alunos",
    valor: (l) => pct(l.alunos_sem_internet, l.alunos),
    formato: (v) => numero(v, 0),
    barra: "escala",
  },
  {
    chave: "matriculas",
    rotulo: "Matrículas",
    unidade: "% desde 2022",
    dica: "Variação das matrículas do ensino regular (infantil, fundamental e médio, todas as redes) desde 2022",
    valor: (l) => l.variacao_matriculas_regulares,
    formato: (v) => comSinal(v),
    barra: "divergente",
  },
  {
    chave: "pib",
    rotulo: "PIB per capita",
    unidade: "R$ mil",
    dica: "PIB per capita do IBGE, em mil reais",
    valor: (l) => (l.pib_per_capita !== null ? l.pib_per_capita / 1000 : null),
    formato: (v) => numero(v, 1),
    barra: null,
  },
  {
    chave: "alertas",
    rotulo: "Alertas",
    unidade: "da aba Onde agir",
    dica: "Quantos alertas da aba Onde agir o município acumula",
    valor: (l) => l.alertas,
    formato: (v) => numero(v),
    barra: null,
  },
];

export interface FiltroRapido {
  chave: string;
  rotulo: string;
  teste: (l: LinhaExplorar) => boolean;
}

export const FILTROS_RAPIDOS: FiltroRapido[] = [
  { chave: "alertas", rotulo: "Dois alertas ou mais", teste: (l) => l.alertas >= 2 },
  { chave: "acima", rotulo: "Acima da mesma riqueza", teste: (l) => (l.diferenca_do_esperado_na_uf ?? 0) >= 0.3 },
  { chave: "abaixo", rotulo: "Abaixo da mesma riqueza", teste: (l) => (l.diferenca_do_esperado_na_uf ?? 0) <= -0.3 },
  { chave: "aprova", rotulo: "Aprova sem aprender", teste: (l) => l.aprova_sem_aprender === true },
  { chave: "atipica", rotulo: "Variação atípica", teste: (l) => l.variacao_atipica },
];

/** Sem acento e em minúsculas, para a busca achar "Sao Jose" em "São José". */
export const normalizar = (texto: string) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export interface Ordem {
  coluna: string;
  crescente: boolean;
}

export function filtrarEOrdenar(linhas: LinhaExplorar[], busca: string, ativos: string[], ordem: Ordem): LinhaExplorar[] {
  const termo = normalizar(busca.trim());
  const testes = FILTROS_RAPIDOS.filter((f) => ativos.includes(f.chave));
  const coluna = COLUNAS.find((c) => c.chave === ordem.coluna);
  const filtradas = linhas.filter((l) => (!termo || normalizar(l.municipio_nome).includes(termo)) && testes.every((f) => f.teste(l)));
  if (!coluna) {
    const sentido = ordem.crescente ? 1 : -1;
    return filtradas.sort((a, b) => sentido * a.municipio_nome.localeCompare(b.municipio_nome, "pt-BR"));
  }
  return filtradas.sort((a, b) => {
    const va = coluna.valor(a);
    const vb = coluna.valor(b);
    // Sem valor vai sempre para o fim, em qualquer sentido.
    if (va === null && vb === null) return a.municipio_nome.localeCompare(b.municipio_nome, "pt-BR");
    if (va === null) return 1;
    if (vb === null) return -1;
    return (ordem.crescente ? va - vb : vb - va) || a.municipio_nome.localeCompare(b.municipio_nome, "pt-BR");
  });
}

/**
 * Posição de cada linha na ordem atual, com empates dividindo a posição (1, 2, 2, 4).
 * Ordenando por nome, é só a contagem.
 */
export function posicoes(linhas: LinhaExplorar[], coluna: string): number[] {
  const c = COLUNAS.find((col) => col.chave === coluna);
  const saida: number[] = [];
  linhas.forEach((l, i) => {
    const anterior = linhas[i - 1];
    const empata = c && anterior && c.valor(l) !== null && c.formato(c.valor(l)!) === c.formato(c.valor(anterior) ?? NaN);
    saida.push(empata ? saida[i - 1]! : i + 1);
  });
  return saida;
}

/** Escala das barras: o 98º percentil do valor absoluto, para um caso extremo não achatar os outros. */
export function escalaDaColuna(linhas: LinhaExplorar[], coluna: Coluna): number {
  const valores = linhas
    .map((l) => coluna.valor(l))
    .filter((v): v is number => v !== null)
    .map(Math.abs)
    .sort((a, b) => a - b);
  if (!valores.length) return 1;
  return valores[Math.min(valores.length - 1, Math.floor(0.98 * (valores.length - 1)))] || 1;
}

/** CSV para Excel em português: separador ";", vírgula decimal e BOM para os acentos. */
export function paraCsv(linhas: LinhaExplorar[], comUf: boolean): string {
  const celula = (v: number | null, casas: number) => (v === null ? "" : v.toFixed(casas).replace(".", ","));
  const cabecalho = ["codigo_ibge", "municipio", ...(comUf ? ["uf"] : []), ...COLUNAS.map((c) => (c.unidade ? `${c.rotulo} (${c.unidade})` : c.rotulo))];
  const casas: Record<string, number> = { ideb: 1, variacao: 1, nota: 2, aprovacao: 1, esperado: 2, alunos: 0, internet: 1, matriculas: 1, pib: 2, alertas: 0 };
  const texto = (s: string) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const corpo = linhas.map((l) =>
    [String(l.municipio), texto(l.municipio_nome), ...(comUf ? [l.uf] : []), ...COLUNAS.map((c) => celula(c.valor(l), casas[c.chave] ?? 2))].join(";"),
  );
  return "﻿" + [cabecalho.join(";"), ...corpo].join("\r\n");
}

export function useExplorar(filtros: Filtros) {
  const d = useOndeAgir(filtros);
  const linhas = useMemo<LinhaExplorar[]>(() => d.alertas.map((a) => ({ ...a.municipio, alertas: a.total })), [d.alertas]);
  return { carregando: d.carregando, erro: d.erro, linhas };
}
