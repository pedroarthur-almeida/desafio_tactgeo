/** Cálculos dos gráficos por município (internet e renda), separados dos componentes para serem testados. */

import type { LinhaMunicipio } from "../../api/tipos";
import { regressao } from "../../util/formato";

/** IDEB a partir do qual o resultado está quase no máximo da escala e pede conferência. */
export const IDEB_QUASE_MAXIMO = 9.5;

/** Quantos municípios, dos maiores para os menores, somam metade do total. */
function quantosSomamMetade(valores: number[]): number {
  const ordenados = [...valores].sort((a, b) => b - a);
  const total = ordenados.reduce((s, v) => s + v, 0);
  let acumulado = 0;
  return ordenados.findIndex((v) => (acumulado += v) >= total / 2) + 1;
}

/**
 * Municípios ordenados por alunos sem internet, com o acumulado e quantos somam metade.
 * `metadeDosAlunos` é a mesma conta para todos os alunos: se for parecida, a concentração
 * dos alunos sem internet só reflete o tamanho das redes.
 */
export function concentracao(linhas: LinhaMunicipio[]) {
  const ordenadas = linhas.filter((l) => (l.alunos_sem_internet ?? 0) > 0).sort((a, b) => b.alunos_sem_internet! - a.alunos_sem_internet!);
  const total = ordenadas.reduce((s, l) => s + l.alunos_sem_internet!, 0);
  let acumulado = 0;
  const curva = ordenadas.map((l) => (acumulado += l.alunos_sem_internet!) / total);
  const metade = curva.findIndex((c) => c >= 0.5) + 1;
  const metadeDosAlunos = quantosSomamMetade(linhas.map((l) => l.alunos ?? 0));
  // Entre os municípios que somam metade, o de maior proporção sem internet.
  const maiorProporcao =
    [...ordenadas.slice(0, metade)].filter((l) => l.alunos).sort((a, b) => b.alunos_sem_internet! / b.alunos! - a.alunos_sem_internet! / a.alunos!)[0] ?? null;
  return { ordenadas, total, curva, metade, metadeDosAlunos, maiorProporcao };
}

/** Correlação entre renda e IDEB e os casos que contrariam a tendência. */
export function relacaoRendaIdeb(linhas: LinhaMunicipio[]) {
  const validas = linhas.filter((l) => (l.pib_per_capita ?? 0) > 0);
  const modelo = regressao(
    validas.map((l) => Math.log(l.pib_per_capita!)),
    validas.map((l) => l.ideb),
  );
  // Casos rotulados: os dois mais ricos abaixo do esperado e os dois com IDEB mais alto
  // entre os mais pobres. Mostram, dentro do gráfico, que a renda não decide o resultado.
  const ricosAbaixo = [...validas]
    .filter((l) => (l.diferenca_do_esperado_na_uf ?? 0) < 0)
    .sort((a, b) => b.pib_per_capita! - a.pib_per_capita!)
    .slice(0, 2);
  const corte = [...validas].sort((a, b) => a.pib_per_capita! - b.pib_per_capita!)[Math.floor(validas.length / 4)]?.pib_per_capita ?? 0;
  // IDEB de 9,5 ou mais fica fora dos exemplos: são casos quase no máximo da escala, que o
  // painel manda conferir (ver docs/dados.md), e não um padrão a seguir.
  const pobresAcima = [...validas]
    .filter((l) => l.pib_per_capita! <= corte && l.ideb < IDEB_QUASE_MAXIMO)
    .sort((a, b) => b.ideb - a.ideb)
    .slice(0, 2);
  return { validas, modelo, destaques: new Set([...ricosAbaixo, ...pobresAcima].map((l) => l.municipio)), ricosAbaixo, pobresAcima };
}
