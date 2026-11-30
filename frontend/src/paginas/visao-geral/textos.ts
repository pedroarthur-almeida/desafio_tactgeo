import { comSinal, lista, numero } from "../../util/formato";

/**
 * Frases montadas a partir dos números, usadas em todas as abas. Ficam fora dos componentes para
 * serem testadas e para que nenhuma conclusão seja escrita à mão para um recorte só.
 */

/** Artigo de cada recorte: "do Ceará", "da Bahia", "de Pernambuco", "do Brasil". */
const ARTIGO: Record<string, "o" | "a" | ""> = {
  Brasil: "o",
  Acre: "o",
  Amapá: "o",
  Amazonas: "o",
  Ceará: "o",
  "Distrito Federal": "o",
  "Espírito Santo": "o",
  Maranhão: "o",
  "Mato Grosso": "o",
  "Mato Grosso do Sul": "o",
  Pará: "o",
  Paraná: "o",
  Piauí: "o",
  "Rio de Janeiro": "o",
  "Rio Grande do Norte": "o",
  "Rio Grande do Sul": "o",
  Tocantins: "o",
  Bahia: "a",
  Paraíba: "a",
};

/** "do Brasil", "da Bahia", "de Pernambuco". */
export function de(nome: string): string {
  const artigo = ARTIGO[nome] ?? "";
  return `${artigo === "o" ? "do" : artigo === "a" ? "da" : "de"} ${nome}`;
}

/** Nome como sujeito da frase, com artigo: "O Ceará", "A Bahia", "Pernambuco". */
export function sujeito(nome: string): string {
  const artigo = ARTIGO[nome] ?? "";
  return artigo ? `${artigo.toUpperCase()} ${nome}` : nome;
}

/** Nome com artigo no meio da frase: "o Ceará", "a Bahia", "Pernambuco". */
export function noMeio(nome: string): string {
  return sujeito(nome).replace(/^(O|A) /, (artigo) => artigo.toLowerCase());
}

/** "nos anos iniciais", "nos anos finais", "no ensino médio" (o rótulo já em minúsculas). */
export function naEtapa(etapa: string): string {
  return `${etapa.startsWith("anos") ? "nos" : "no"} ${etapa}`;
}

/** "no Brasil", "na Bahia", "em Pernambuco". */
export function em(nome: string): string {
  const artigo = ARTIGO[nome] ?? "";
  return `${artigo === "o" ? "no" : artigo === "a" ? "na" : "em"} ${nome}`;
}

/** Comparação com o Brasil, tratando o empate. */
export function comparadoAoBrasil(valor: number, brasil: number): string {
  const diferenca = Math.round((valor - brasil) * 10) / 10;
  if (diferenca === 0) return "igual ao do Brasil";
  return diferenca > 0 ? "acima do Brasil" : "abaixo do Brasil";
}

export interface PontoDaSerie {
  ano: number;
  ideb: number;
}

/** "0,4 ponto", "2,1 pontos": singular abaixo de 2, como se lê o número. */
export function pontos(valor: number): string {
  const v = Math.abs(valor);
  return `${numero(v, 1)} ${v < 2 ? "ponto" : "pontos"}`;
}

/** "de 0,8 para 0,3 ponto": a unidade uma vez só, concordando com o segundo número. */
export function deAte(inicial: number, final: number): string {
  return `de ${numero(Math.abs(inicial), 1)} para ${pontos(final)}`;
}

/**
 * Título e texto do gráfico de evolução: o recorte comparado ao Brasil em todas as edições
 * que os dois têm. Sem `brasil` (o recorte é o próprio Brasil), descreve a série e as quedas.
 */
export function leituraDaEvolucao(nome: string, recorte: PontoDaSerie[], brasil: PontoDaSerie[] | null): { titulo: string; texto: string } {
  const primeiro = recorte[0]!;
  const ultimo = recorte[recorte.length - 1]!;
  const caminho = (s: PontoDaSerie[]) =>
    `de ${numero(s[0]!.ideb, 1)} para ${numero(s[s.length - 1]!.ideb, 1)} (${comSinal(s[s.length - 1]!.ideb - s[0]!.ideb)})`;

  if (!brasil) {
    const quedas = recorte
      .slice(1)
      .filter((p, i) => p.ideb < recorte[i]!.ideb)
      .map((p) => p.ano);
    return {
      titulo: `O IDEB ${de(nome)} foi de ${numero(primeiro.ideb, 1)} para ${numero(ultimo.ideb, 1)} de ${primeiro.ano} a ${ultimo.ano}`,
      texto: quedas.length ? `Caiu em ${lista(quedas.map(String))}; nas outras edições, subiu ou se manteve.` : "Subiu ou se manteve em todas as edições.",
    };
  }

  const doBrasil = new Map(brasil.map((p) => [p.ano, p.ideb]));
  const comuns = recorte.filter((p) => doBrasil.has(p.ano));
  const diferencas = comuns.map((p) => Math.round((p.ideb - doBrasil.get(p.ano)!) * 10) / 10);
  const [d0, d1] = [diferencas[0]!, diferencas[diferencas.length - 1]!];
  const inicio = comuns[0]!.ano;
  const quem = sujeito(nome);
  let titulo: string;
  if (diferencas.every((d) => d < 0) || diferencas.every((d) => d > 0)) {
    const lado = d1 < 0 ? "abaixo" : "acima";
    const mudanca = Math.abs(d1) - Math.abs(d0);
    titulo =
      mudanca <= -0.1
        ? `${quem} ficou ${lado} do Brasil em todas as edições desde ${inicio}, mas a distância caiu ${deAte(d0, d1)}`
        : mudanca >= 0.1
          ? `${quem} ficou ${lado} do Brasil em todas as edições desde ${inicio}, e a distância cresceu ${deAte(d0, d1)}`
          : `${quem} ficou ${lado} do Brasil em todas as edições desde ${inicio}, a cerca de ${pontos(d1)} de distância`;
  } else {
    // Última edição em que a posição em relação ao Brasil mudou.
    let k = diferencas.length - 1;
    while (k > 0 && Math.sign(diferencas[k - 1]!) === Math.sign(diferencas[k]!)) k--;
    const ano = comuns[k]!.ano;
    const lado = d1 > 0 ? "acima" : "abaixo";
    if (d1 === 0) titulo = `${quem} empatou com o Brasil em ${ano}`;
    else if (k < diferencas.length - 1) titulo = `${quem} está ${lado} do Brasil desde ${ano}`;
    else {
      // A troca de lado aconteceu na própria edição: "desde 2025" não diria nada.
      const sempreDoOutroLado = diferencas.slice(0, -1).every((d) => Math.sign(d) === -Math.sign(d1));
      titulo = sempreDoOutroLado
        ? `${quem} ficou ${lado} do Brasil em ${ano}, pela primeira vez desde ${inicio}`
        : `${quem} voltou a ficar ${lado} do Brasil em ${ano}`;
    }
  }
  const brasilComum = brasil.filter((p) => p.ano >= inicio);
  return {
    titulo,
    texto: `De ${inicio} a ${ultimo.ano}, o IDEB ${de(nome)} foi ${caminho(comuns)}; o do Brasil, ${caminho(brasilComum)}.`,
  };
}

export interface UfComparada {
  sigla: string;
  nome: string;
  ideb: number;
  anterior: number | null;
}

/**
 * Título e texto do gráfico das UFs. A manchete e os cartões já dão a posição e a variação
 * do recorte; aqui entra o que só a comparação com todas mostra: a distância até a primeira
 * (ou, para a primeira, até a última), quantas subiram e quantas estão acima do Brasil.
 */
export function leituraDasUfs(
  nome: string,
  sigla: string | null,
  ufs: UfComparada[],
  brasil: number | null,
  anoAnterior: number,
  variacaoJaDita = false,
): { titulo: string; texto: string } {
  const ordenadas = [...ufs].sort((a, b) => b.ideb - a.ideb);
  const primeira = ordenadas[0]!;
  const ultima = ordenadas[ordenadas.length - 1]!;
  const recorte = sigla ? ordenadas.find((u) => u.sigla === sigla) : undefined;
  const n = ordenadas.length;
  const amplitude = Math.round((primeira.ideb - ultima.ideb) * 10) / 10;

  let titulo: string;
  if (recorte && recorte.ideb < primeira.ideb) {
    titulo = `${sujeito(nome)} está a ${pontos(Math.round((primeira.ideb - recorte.ideb) * 10) / 10)} ${de(primeira.nome)}, a UF com maior IDEB`;
  } else if (recorte) {
    titulo = `A UF com menor IDEB, ${noMeio(ultima.nome)}, está ${pontos(Math.round((recorte.ideb - ultima.ideb) * 10) / 10)} abaixo ${de(nome)}`;
  } else {
    titulo = `${pontos(amplitude)} ${amplitude < 2 ? "separa" : "separam"} a UF com maior IDEB, ${noMeio(primeira.nome)}, da com menor, ${noMeio(ultima.nome)}`;
  }

  const partes: string[] = [];
  const comAnterior = ordenadas.filter((u) => u.anterior !== null);
  if (recorte) {
    // O que só a comparação mostra sobre o recorte: quanto ele andou perto das outras e quem está ao lado.
    if (recorte.anterior !== null && !variacaoJaDita) {
      const v = Math.round((recorte.ideb - recorte.anterior) * 10) / 10;
      const outras = comAnterior.filter((u) => u.sigla !== recorte.sigla);
      const menos = outras.filter((u) => Math.round((u.ideb - u.anterior!) * 10) / 10 < v).length;
      const comparacao =
        menos === outras.length
          ? "mais que todas as outras UFs"
          : menos === 0
            ? "menos que todas as outras UFs"
            : `mais que ${menos} das ${outras.length} outras UFs`;
      const movimento = v > 0 ? `subiu ${pontos(v)}` : v < 0 ? `caiu ${pontos(v)}` : "ficou estável";
      partes.push(`Desde ${anoAnterior}, ${noMeio(nome)} ${movimento}: ${comparacao}.`);
    }
    const i = ordenadas.indexOf(recorte);
    const acima = ordenadas
      .slice(0, i)
      .reverse()
      .find((u) => u.ideb > recorte.ideb);
    const abaixo = ordenadas.slice(i + 1).find((u) => u.ideb < recorte.ideb);
    if (acima && abaixo)
      partes.push(
        `Logo acima está ${noMeio(acima.nome)} (${numero(acima.ideb, 1)}); logo abaixo, ${noMeio(abaixo.nome)} (${numero(abaixo.ideb, 1)}).`.replace(
          /^./,
          (c) => c.toUpperCase(),
        ),
      );
    else if (abaixo) partes.push(`Logo abaixo está ${noMeio(abaixo.nome)} (${numero(abaixo.ideb, 1)}).`);
    else if (acima) partes.push(`Logo acima está ${noMeio(acima.nome)} (${numero(acima.ideb, 1)}).`);
  } else {
    if (comAnterior.length) {
      const subiram = comAnterior.filter((u) => u.ideb > u.anterior!).length;
      const cairam = comAnterior.filter((u) => u.ideb < u.anterior!).length;
      const total = comAnterior.length;
      partes.push(
        subiram === total
          ? `Desde ${anoAnterior}, todas as ${total} UFs subiram o IDEB.`
          : `Desde ${anoAnterior}, ${subiram} das ${total} UFs subiram o IDEB${cairam ? ` e ${cairam} ${cairam === 1 ? "caiu" : "caíram"}` : ""}.`,
      );
    }
    if (brasil !== null) partes.push(`${ordenadas.filter((u) => u.ideb > brasil).length} das ${n} estão acima do Brasil (${numero(brasil, 1)}).`);
  }
  return { titulo, texto: partes.join(" ") };
}

/** Leitura da correlação entre renda e IDEB, sem sugerir causa. */
export function leituraDaRenda(nome: string, r: number): string {
  const forca = Math.abs(r);
  const lugar = em(nome).replace(/^./, (c) => c.toUpperCase());
  if (forca < 0.2) return `${lugar}, ser mais rico quase não muda o IDEB`;
  if (forca < 0.4) return `${lugar}, a riqueza explica pouco do IDEB`;
  return r > 0 ? `${lugar}, municípios mais ricos tendem a ter IDEB maior` : `${lugar}, municípios mais ricos tendem a ter IDEB menor`;
}
