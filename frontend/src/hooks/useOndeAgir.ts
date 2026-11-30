/**
 * Dados da aba Onde agir: os alertas das outras análises reunidos por município. Cada alerta
 * ativo tem uma gravidade (0 a 1: quão longe do limite está), e a ordenação usa a gravidade
 * somada, para não tratar "um pouco abaixo" e "muito abaixo" como a mesma coisa.
 */

import { useMemo } from "react";

import { useTabela, useTrajetoria } from "../api/consultas";
import type { LinhaMunicipio } from "../api/tipos";
import type { Filtros } from "../filtros";
import { comSinal, numero } from "../util/formato";
import { trajetoriaNaEdicao } from "./useAprendizagem";

export interface Contexto {
  recorrentes: Set<number>;
  limiteNota: number | null;
  /** Municípios com a passagem dos anos iniciais para os finais calculada (os outros: sem dado). */
  comTrajetoria?: Set<number>;
}

export interface Avaliacao {
  texto: string;
  /** 0 = no limite; 1 = muito além dele. */
  gravidade: number;
}

export interface Alerta {
  chave: string;
  titulo: string;
  unidade: string;
  criterio: string;
  /** Por que o alerta importa para quem planeja, em linguagem simples. */
  porque: string;
  avaliar: (l: LinhaMunicipio, c: Contexto) => Avaliacao | null;
  /** Valor do município quando o alerta não está ativo; nulo se a fonte não traz o dado. */
  valor: (l: LinhaMunicipio, c: Contexto) => string | null;
}

const limitar = (v: number) => Math.max(0, Math.min(1, v));

export const ALERTAS: Alerta[] = [
  {
    chave: "esperado",
    titulo: "Abaixo da mesma riqueza",
    unidade: "pontos de IDEB",
    criterio: "IDEB 0,3 ponto ou mais abaixo do de municípios de mesma riqueza na UF",
    porque: "O município rende menos do que outros com a mesma realidade econômica conseguem: a renda não explica a diferença.",
    avaliar: (l) => {
      const d = l.diferenca_do_esperado_na_uf;
      return d !== null && d <= -0.3 ? { texto: comSinal(d), gravidade: limitar((-d - 0.3) / 1.2) } : null;
    },
    valor: (l) => (l.diferenca_do_esperado_na_uf !== null ? comSinal(l.diferenca_do_esperado_na_uf) : null),
  },
  {
    chave: "aprova",
    titulo: "Aprova sem aprender",
    unidade: "nota no SAEB",
    criterio: "Aprovação de 98% ou mais com nota entre as 25% mais baixas do país",
    porque: "O IDEB parece razoável por causa da aprovação, mas os alunos avançam de ano sem aprender o esperado.",
    avaliar: (l, c) =>
      l.aprova_sem_aprender && l.nota_media !== null
        ? { texto: numero(l.nota_media, 1), gravidade: c.limiteNota ? limitar((c.limiteNota - l.nota_media) / 0.8) : 0.5 }
        : null,
    valor: (l) => (l.nota_media !== null ? numero(l.nota_media, 1) : null),
  },
  {
    chave: "internet",
    titulo: "Sem internet",
    unidade: "% dos alunos",
    criterio: "Metade ou mais dos alunos da rede em escolas sem internet para os alunos",
    porque: "Sem conexão para uso dos alunos, a escola fica sem pesquisa, plataformas e avaliações digitais.",
    avaliar: (l) => {
      const p = l.alunos ? (l.alunos_sem_internet ?? 0) / l.alunos : null;
      return p !== null && p >= 0.5 ? { texto: `${numero(p * 100)}%`, gravidade: limitar((p - 0.5) / 0.5) } : null;
    },
    valor: (l) => (l.alunos ? `${numero((100 * (l.alunos_sem_internet ?? 0)) / l.alunos)}%` : null),
  },
  {
    chave: "matriculas",
    titulo: "Matrículas em queda",
    unidade: "desde 2022",
    criterio: "Matrículas do ensino regular 10% ou mais abaixo das de 2022",
    porque: "Menos alunos pedem rever turmas, transporte e a rede de escolas, sem afastar a escola de quem fica.",
    avaliar: (l) => {
      const v = l.variacao_matriculas_regulares;
      return v !== null && v <= -10 ? { texto: `${comSinal(v, 0)}%`, gravidade: limitar((-v - 10) / 20) } : null;
    },
    valor: (l) => (l.variacao_matriculas_regulares !== null ? `${comSinal(l.variacao_matriculas_regulares, 0)}%` : null),
  },
  {
    chave: "atipica",
    titulo: "Variação atípica",
    unidade: "pontos desde a edição anterior",
    criterio: "IDEB mudou 2 pontos ou mais desde a edição anterior; vale conferir antes de concluir",
    porque: "Uma mudança tão grande em dois anos é rara: pode ser avanço real ou problema na aplicação da prova.",
    avaliar: (l) => (l.variacao_atipica && l.variacao !== null ? { texto: comSinal(l.variacao), gravidade: limitar((Math.abs(l.variacao) - 2) / 2) } : null),
    valor: (l) => (l.variacao !== null ? comSinal(l.variacao) : null),
  },
  {
    chave: "anos-finais",
    titulo: "Anos finais",
    unidade: "perda recorrente",
    criterio: "Perdeu 20 posições ou mais dos anos iniciais para os finais em 3 das 4 últimas edições",
    porque: "A queda se repete: o problema está na passagem para os anos finais, e não num ano ruim.",
    avaliar: (l, c) => (c.recorrentes.has(l.municipio) ? { texto: "sim", gravidade: 1 } : null),
    valor: (l, c) => (c.comTrajetoria?.has(l.municipio) ? "não" : null),
  },
];

export interface LinhaDeAlertas {
  municipio: LinhaMunicipio;
  celulas: (Avaliacao | null)[];
  /** Valor de cada alerta fora do limite (nulo: sem dado), para a célula não ficar em branco. */
  valores: (string | null)[];
  total: number;
  /** Cada alerta ativo vale de 0,5 (no limite) a 1 (muito além dele). */
  pontuacao: number;
}

export function reunirAlertas(linhas: LinhaMunicipio[], contexto: Contexto): LinhaDeAlertas[] {
  return linhas
    .map((municipio) => {
      const celulas = ALERTAS.map((a) => a.avaliar(municipio, contexto));
      const ativos = celulas.filter((c): c is Avaliacao => c !== null);
      const valores = ALERTAS.map((a) => a.valor(municipio, contexto));
      return { municipio, celulas, valores, total: ativos.length, pontuacao: ativos.reduce((s, c) => s + 0.5 + 0.5 * c.gravidade, 0) };
    })
    .sort((a, b) => b.total - a.total || b.pontuacao - a.pontuacao || (b.municipio.alunos ?? 0) - (a.municipio.alunos ?? 0));
}

export function useOndeAgir(filtros: Filtros, ativo = true) {
  const tabela = useTabela(filtros, ativo);
  const trajetoria = useTrajetoria(filtros, ativo);
  const naEdicao = useMemo(() => (trajetoria.data ? trajetoriaNaEdicao(trajetoria.data, filtros.ano) : []), [trajetoria.data, filtros.ano]);
  const recorrentes = useMemo(() => new Set(naEdicao.filter((l) => l.recorrente).map((l) => l.municipio)), [naEdicao]);
  const comTrajetoria = useMemo(() => new Set(naEdicao.map((l) => l.municipio)), [naEdicao]);
  const linhas = useMemo(() => tabela.data?.municipios ?? [], [tabela.data]);
  const limiteNota = tabela.data?.parametros.nota_quartil_inferior ?? null;
  const alertas = useMemo(() => reunirAlertas(linhas, { recorrentes, limiteNota, comTrajetoria }), [linhas, recorrentes, limiteNota, comTrajetoria]);
  const porAlerta = useMemo(() => ALERTAS.map((_, i) => alertas.filter((a) => a.celulas[i]).length), [alertas]);
  return { carregando: !tabela.data || !trajetoria.data, erro: tabela.error ?? trajetoria.error, linhas, alertas, porAlerta };
}
