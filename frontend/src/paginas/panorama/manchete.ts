/**
 * Manchete do Panorama e leitura da desigualdade.
 *
 * A manchete destaca o que é incomum no recorte em comparação com as outras UFs, e não o
 * que acontece em todas (o IDEB dos anos iniciais subiu nas 27 UFs de 2023 para 2025:
 * "o IDEB subiu" não diz nada sobre nenhuma delas).
 *
 * A desigualdade é lida em pontos e em proporção da mediana. Quando todos os municípios
 * sobem, a distância em pontos tende a crescer junto: de 2005 a 2025, ela cresceu em 18
 * das 27 UFs nos anos iniciais, mas em proporção da mediana caiu em 22.
 */

import type { IdebOficial } from "../../api/tipos";
import { comSinal, lista, numero } from "../../util/formato";
import { de, em, naEtapa, sujeito } from "./textos";

const maiuscula = (texto: string) => texto.replace(/^./, (c) => c.toUpperCase());

export interface Faixa {
  ano: number;
  p10: number;
  mediana: number;
  amplitude: number;
}

export type TipoDeDesigualdade = "mais" | "menos" | "acompanhou" | "estavel";

export interface LeituraDaDesigualdade {
  tipo: TipoDeDesigualdade;
  inicial: Faixa;
  final: Faixa;
  /** Amplitude em proporção da mediana, no início e no fim. */
  proporcao: [number, number];
}

/** Variação de 10% ou mais conta como mudança; menos que isso, estável. */
const MUDANCA = 0.1;

export function leituraDaDesigualdade(inicial: Faixa, final: Faixa): LeituraDaDesigualdade {
  const pontos = final.amplitude / inicial.amplitude;
  const proporcao: [number, number] = [inicial.amplitude / inicial.mediana, final.amplitude / final.mediana];
  const relativa = proporcao[1] / proporcao[0];
  let tipo: TipoDeDesigualdade = "estavel";
  if (pontos >= 1 + MUDANCA && relativa >= 1 + MUDANCA) tipo = "mais";
  else if (pontos <= 1 - MUDANCA) tipo = "menos";
  else if (pontos >= 1 + MUDANCA) tipo = "acompanhou";
  return { tipo, inicial, final, proporcao };
}

const pct = (v: number) => `${numero(v * 100)}%`;

export function fraseDaDesigualdade(l: LeituraDaDesigualdade): string {
  const desde = `Desde ${l.inicial.ano}, a distância entre os municípios do topo e os da base`;
  if (l.tipo === "mais") return `${desde} cresceu mais que o próprio IDEB.`;
  if (l.tipo === "menos") return `${desde} diminuiu.`;
  if (l.tipo === "acompanhou")
    return `${desde} cresceu em pontos, mas ${l.proporcao[1] < l.proporcao[0] * (1 - MUDANCA) ? "caiu" : "ficou estável"} em proporção ao IDEB.`;
  return `${desde} ficou estável.`;
}

export function tituloDaDesigualdade(l: LeituraDaDesigualdade): string {
  const ano = l.inicial.ano;
  if (l.tipo === "mais") return `A distância entre os municípios cresceu mais que o IDEB desde ${ano}`;
  if (l.tipo === "menos") return `A distância entre os melhores e os piores municípios diminuiu desde ${ano}`;
  if (l.tipo === "acompanhou") return "A distância entre os municípios cresceu em pontos, mas os municípios subiram juntos";
  return `A distância entre os melhores e os piores municípios ficou estável desde ${ano}`;
}

export function legendaDaDesigualdade(l: LeituraDaDesigualdade): string {
  return `pontos de IDEB separam os 10% melhores dos 10% piores municípios, em ${l.inicial.ano} e em ${l.final.ano}; em proporção da mediana, de ${pct(l.proporcao[0])} para ${pct(l.proporcao[1])}`;
}

/** O que fazer com a leitura: aponta o grupo de baixo e quanto ele está longe da mediana. */
export function acaoDaDesigualdade(l: LeituraDaDesigualdade): string {
  const distancia = numero(l.final.mediana - l.final.p10, 1);
  if (l.tipo === "mais") return `O grupo de baixo ficou para trás: os 10% piores estão ${distancia} ponto abaixo da mediana. Política igual para todos tende a manter essa distância.`;
  return `Os municípios avançaram juntos, mas os 10% piores ainda estão ${distancia} ponto abaixo da mediana: é esse grupo que precisa de apoio específico.`;
}

export interface FatosDoRecorte {
  nome: string;
  /** Rótulo da etapa em minúsculas: "anos iniciais". */
  etapa: string;
  ano: number;
  ideb: number | null;
  variacao: number | null;
  brasil: number | null;
  variacaoBrasil: number | null;
  /** Posição do IDEB entre as UFs (com empates); nulo no recorte do Brasil. */
  posicao: { lugar: number; total: number; empatadas: string[] } | null;
  /** Posição da variação entre as UFs, de cima e de baixo (com empates). */
  posicaoDaVariacao: { deCima: number; deBaixo: number; empatadas: number } | null;
  /** Alunos da rede pública em escolas sem internet para os alunos, no recorte e no Brasil (%). */
  internet: { recorte: number; brasil: number } | null;
  desigualdade: LeituraDaDesigualdade | null;
}

/**
 * Compara duas variações levando em conta a direção: "mais que o Brasil (+0,4)" só quando
 * as duas sobem; quando uma sobe e a outra cai (ou fica estável), diz o que o Brasil fez.
 */
export function comparadoAVariacaoDoBrasil(v: number, brasil: number): string {
  const sentido = (x: number) => (x > 0 ? 1 : x < 0 ? -1 : 0);
  const quanto = `${numero(Math.abs(brasil), 1)} ponto`;
  if (sentido(v) !== sentido(brasil)) {
    if (brasil === 0) return "enquanto o do Brasil ficou estável";
    return `enquanto o do Brasil ${brasil > 0 ? "subiu" : "caiu"} ${quanto}`;
  }
  if (v === 0) return "como o do Brasil";
  if (Math.abs(v - brasil) < 0.05) return `no mesmo ritmo do Brasil (${comSinal(brasil)})`;
  const maior = Math.abs(v) > Math.abs(brasil);
  return `${maior ? "mais" : "menos"} que o Brasil (${comSinal(brasil)})`;
}

/** Ordinal com o artigo certo: "o maior", "o 2º maior"; "a maior alta", "a 3ª maior alta". */
const ordinal = (k: number, genero: "o" | "a") => (k === 1 ? "" : `${k}${genero === "o" ? "º" : "ª"} `);

/**
 * Escolhe a manchete pelo fato mais incomum, nesta ordem: posição entre as 3 primeiras ou
 * as 3 últimas UFs; variação entre as 3 maiores ou menores; distância de 0,5 ponto ou mais
 * para o Brasil; internet 10 pontos percentuais acima ou abaixo do país; desigualdade que
 * mudou de verdade. Sem nada disso, a variação comparada à do Brasil.
 */
export function escolherManchete(f: FatosDoRecorte): string {
  const nome = f.nome;
  const etapa = naEtapa(f.etapa);
  const anterior = f.ano - 2;
  if (f.ideb === null) return `O IDEB ${de(nome)} em números.`;

  if (f.posicao) {
    const { lugar, total, empatadas } = f.posicao;
    const empate = empatadas.length ? `, empatado com ${lista(empatadas)}` : "";
    if (lugar <= 3) return `${sujeito(nome)} tem o ${ordinal(lugar, "o")}maior IDEB do país ${etapa}${empate}.`;
    const deBaixo = total - lugar - empatadas.length + 1;
    if (deBaixo <= 3) return `${sujeito(nome)} tem o ${ordinal(deBaixo, "o")}menor IDEB do país ${etapa}${empate}.`;
  }

  // Posição da variação só conta se não estiver empatada com muitas UFs: com 11 UFs em +0,3,
  // "a 2ª menor alta" não destaca nenhuma delas.
  if (f.posicaoDaVariacao && f.posicaoDaVariacao.empatadas <= 1 && f.variacao !== null && f.variacaoBrasil !== null) {
    const { deCima, deBaixo } = f.posicaoDaVariacao;
    const contra = `contra ${comSinal(f.variacaoBrasil)} no Brasil`;
    if (deCima <= 3 && f.variacao > f.variacaoBrasil)
      return `O IDEB ${de(nome)} teve a ${ordinal(deCima, "a")}maior alta do país desde ${anterior}: ${comSinal(f.variacao)} ponto, ${contra}.`;
    if (deBaixo <= 3 && f.variacao < f.variacaoBrasil)
      return f.variacao <= 0
        ? `O IDEB ${de(nome)} ${f.variacao < 0 ? `caiu ${numero(-f.variacao, 1)} ponto` : "não subiu"} desde ${anterior}, enquanto o do Brasil variou ${comSinal(f.variacaoBrasil)}.`
        : `O IDEB ${de(nome)} teve a ${ordinal(deBaixo, "a")}menor alta do país desde ${anterior}: ${comSinal(f.variacao)} ponto, ${contra}.`;
  }

  if (f.posicao && f.brasil !== null && Math.abs(f.ideb - f.brasil) >= 0.5) {
    const diferenca = Math.abs(Math.round((f.ideb - f.brasil) * 10) / 10);
    return `${sujeito(nome)} está ${numero(diferenca, 1)} ponto ${f.ideb > f.brasil ? "acima" : "abaixo"} do Brasil ${etapa}.`;
  }

  if (f.posicao && f.internet && Math.abs(f.internet.recorte - f.internet.brasil) >= 10) {
    const { recorte, brasil } = f.internet;
    return `${maiuscula(em(nome))}, ${numero(recorte)}% dos alunos da rede pública estudam em escolas sem internet para os alunos, contra ${numero(brasil)}% no país.`;
  }

  if (f.desigualdade && (f.desigualdade.tipo === "mais" || f.desigualdade.tipo === "menos")) {
    return `${maiuscula(em(nome))}, a distância entre os municípios ${f.desigualdade.tipo === "mais" ? "cresceu mais que o IDEB" : "diminuiu"} desde ${f.desigualdade.inicial.ano}.`;
  }

  if (f.variacao === null) return `O IDEB ${de(nome)} em números.`;
  const verbo = f.variacao > 0 ? "subiu" : f.variacao < 0 ? "caiu" : "ficou estável";
  const quanto = f.variacao === 0 ? "" : ` ${numero(Math.abs(f.variacao), 1)} ponto`;
  if (!f.posicao || f.variacaoBrasil === null) return `O IDEB ${de(nome)} ${verbo}${quanto} desde ${anterior}.`;
  return `O IDEB ${de(nome)} ${verbo}${quanto} desde ${anterior}, ${comparadoAVariacaoDoBrasil(f.variacao, f.variacaoBrasil)}.`;
}

/** Posição com empates: 1 + quantos são maiores (de cima) ou menores (de baixo). */
const posicaoEntre = (valores: number[], v: number) => ({
  deCima: valores.filter((x) => x > v).length + 1,
  deBaixo: valores.filter((x) => x < v).length + 1,
});

/**
 * Fatos do recorte a partir do IDEB oficial (edição escolhida e a anterior) e das faixas de
 * desigualdade com municípios suficientes. `uf` nulo é o Brasil.
 */
export function montarFatos(p: {
  nome: string;
  etapa: string;
  ano: number;
  uf: string | null;
  oficial: IdebOficial[];
  faixas: Faixa[];
  internet: { recorte: number; brasil: number } | null;
}): FatosDoRecorte {
  const de = (abrangencia: string, ano: number, uf?: string | null) =>
    p.oficial.find((l) => l.abrangencia === abrangencia && l.ano === ano && (uf ? l.uf === uf : true))?.ideb ?? null;
  const ideb = p.uf ? de("UF", p.ano, p.uf) : de("BRASIL", p.ano);
  const anterior = p.uf ? de("UF", p.ano - 2, p.uf) : de("BRASIL", p.ano - 2);
  const brasil = de("BRASIL", p.ano);
  const brasilAnterior = de("BRASIL", p.ano - 2);
  const arred = (v: number) => Math.round(v * 10) / 10;
  const variacao = ideb !== null && anterior !== null ? arred(ideb - anterior) : null;
  const variacaoBrasil = brasil !== null && brasilAnterior !== null ? arred(brasil - brasilAnterior) : null;

  const ufs = p.oficial.filter((l) => l.abrangencia === "UF" && l.ano === p.ano && l.ideb !== null);
  const naUf = p.uf !== null && ideb !== null && ufs.some((u) => u.uf === p.uf);
  const variacoes = ufs
    .map((u) => {
      const antes = de("UF", p.ano - 2, u.uf);
      return antes !== null ? arred(u.ideb! - antes) : null;
    })
    .filter((v): v is number => v !== null);

  const primeira = p.faixas[0];
  const ultima = p.faixas[p.faixas.length - 1];
  return {
    nome: p.nome,
    etapa: p.etapa,
    ano: p.ano,
    ideb,
    variacao,
    brasil,
    variacaoBrasil,
    posicao: naUf
      ? {
          lugar: posicaoEntre(ufs.map((u) => u.ideb!), ideb!).deCima,
          total: ufs.length,
          empatadas: ufs.filter((u) => u.uf !== p.uf && u.ideb === ideb).map((u) => u.uf!),
        }
      : null,
    posicaoDaVariacao:
      naUf && variacao !== null && variacoes.length > 3
        ? { ...posicaoEntre(variacoes, variacao), empatadas: variacoes.filter((v) => v === variacao).length - 1 }
        : null,
    internet: p.internet,
    desigualdade: primeira && ultima && primeira !== ultima && ultima.ano === p.ano ? leituraDaDesigualdade(primeira, ultima) : null,
  };
}
