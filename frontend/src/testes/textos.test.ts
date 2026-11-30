import { describe, expect, it } from "vitest";

import { comparadoAVariacaoDoBrasil, escolherManchete, leituraDaDesigualdade, type FatosDoRecorte } from "../paginas/visao-geral/manchete";
import { comparadoAoBrasil, de, em, leituraDaRenda, sujeito } from "../paginas/visao-geral/textos";
import { comSinal, numero, percentil, regressao } from "../util/formato";

// Pernambuco, anos iniciais, rede pública: 2005 e 2025.
const pe2005 = { ano: 2005, p10: 2.4, mediana: 2.8, amplitude: 0.94 };
const pe2025 = { ano: 2025, p10: 5.0, mediana: 5.8, amplitude: 1.7 };

describe("leitura da desigualdade", () => {
  it("distância que cresce em pontos, mas cai em proporção da mediana, não é mais desigualdade", () => {
    const l = leituraDaDesigualdade(pe2005, pe2025);
    expect(l.tipo).toBe("acompanhou");
    expect(l.proporcao[1]).toBeLessThan(l.proporcao[0]);
  });
  it("mais desigual só quando cresce nas duas medidas", () => {
    expect(leituraDaDesigualdade(pe2005, { ...pe2025, amplitude: 2.6 }).tipo).toBe("mais");
  });
  it("menos desigual quando a distância cai em pontos", () => {
    expect(leituraDaDesigualdade({ ano: 2005, p10: 2, mediana: 3.6, amplitude: 2.4 }, { ano: 2025, p10: 5, mediana: 6.2, amplitude: 2.1 }).tipo).toBe("menos");
  });
});

const base: FatosDoRecorte = {
  nome: "Pernambuco",
  etapa: "anos iniciais",
  ano: 2025,
  ideb: 5.8,
  variacao: 0.5,
  brasil: 6.1,
  variacaoBrasil: 0.4,
  posicao: { lugar: 17, total: 27, empatadas: ["RJ", "TO"] },
  posicaoDaVariacao: { deCima: 8, deBaixo: 19, empatadas: 4 },
};

describe("manchete", () => {
  it("sem nada incomum, compara a variação com a do Brasil", () => {
    expect(escolherManchete(base)).toBe("O IDEB de Pernambuco subiu 0,5 ponto desde 2023, mais que o Brasil (+0,4).");
  });
  it("compara a variação com a do Brasil respeitando a direção", () => {
    expect(comparadoAVariacaoDoBrasil(0, -0.2)).toBe("enquanto o do Brasil caiu 0,2 ponto");
    expect(comparadoAVariacaoDoBrasil(-0.3, -0.1)).toBe("mais que o Brasil (−0,1)");
    expect(comparadoAVariacaoDoBrasil(0.2, 0)).toBe("enquanto o do Brasil ficou estável");
    expect(comparadoAVariacaoDoBrasil(0.5, 0.4)).toBe("mais que o Brasil (+0,4)");
  });
  it("posição entre as três primeiras vem primeiro, com artigo e empate", () => {
    expect(escolherManchete({ ...base, nome: "Ceará", posicao: { lugar: 2, total: 27, empatadas: [] } })).toBe(
      "O Ceará tem o 2º maior IDEB do país nos anos iniciais.",
    );
    expect(escolherManchete({ ...base, nome: "São Paulo", posicao: { lugar: 3, total: 27, empatadas: ["SC"] } })).toBe(
      "São Paulo tem o 3º maior IDEB do país nos anos iniciais, empatado com SC.",
    );
  });
  it("variação empatada com muitas UFs não vira destaque", () => {
    const m = escolherManchete({ ...base, variacao: 0.3, posicaoDaVariacao: { deCima: 16, deBaixo: 2, empatadas: 10 } });
    expect(m).not.toContain("menor alta");
  });
  it("distância de meio ponto ou mais para o Brasil", () => {
    expect(escolherManchete({ ...base, ideb: 5.4 })).toBe("Pernambuco está 0,7 ponto abaixo do Brasil nos anos iniciais.");
  });
  it("no Brasil, a variação sem comparação", () => {
    expect(escolherManchete({ ...base, nome: "Brasil", posicao: null, posicaoDaVariacao: null })).toBe("O IDEB do Brasil subiu 0,5 ponto desde 2023.");
  });
});

describe("leitura da relação entre renda e IDEB", () => {
  it("correlação fraca não vira afirmação de efeito", () => {
    expect(leituraDaRenda("Pernambuco", -0.1)).toBe("Em Pernambuco, ser mais rico quase não muda o IDEB");
  });
  it("correlação moderada positiva", () => {
    expect(leituraDaRenda("Brasil", 0.45)).toContain("tendem a ter IDEB maior");
  });
});

describe("formatação", () => {
  it("usa vírgula decimal e o sinal de menos tipográfico", () => {
    expect(numero(-0.1, 2)).toBe("−0,10");
    expect(numero(1580128)).toBe("1.580.128");
    expect(comSinal(0.5)).toBe("+0,5");
    expect(comSinal(-0.2)).toBe("−0,2");
  });
  it("percentil com interpolação linear, igual ao do backend", () => {
    expect(percentil([5.2, 5.8, 7.4], 0.1)).toBeCloseTo(5.32);
    expect(percentil([5.2, 5.8, 7.4], 0.9)).toBeCloseTo(7.08);
  });
  it("regressão e correlação", () => {
    const resultado = regressao([1, 2, 3, 4], [2, 4, 6, 8])!;
    expect(resultado.inclinacao).toBeCloseTo(2);
    expect(resultado.r).toBeCloseTo(1);
  });
});

describe("nomes dos recortes", () => {
  it("usa o artigo certo de cada UF e do Brasil", () => {
    expect(de("Brasil")).toBe("do Brasil");
    expect(de("Bahia")).toBe("da Bahia");
    expect(de("Pernambuco")).toBe("de Pernambuco");
    expect(em("Ceará")).toBe("no Ceará");
    expect(sujeito("Bahia")).toBe("A Bahia");
    expect(sujeito("Pernambuco")).toBe("Pernambuco");
    expect(leituraDaRenda("Bahia", 0.1)).toBe("Na Bahia, ser mais rico quase não muda o IDEB");
  });
  it("trata o empate com o Brasil", () => {
    expect(comparadoAoBrasil(4.3, 4.3)).toBe("igual ao do Brasil");
    expect(comparadoAoBrasil(5.8, 6.1)).toBe("abaixo do Brasil");
  });
});

describe("preposição da etapa", async () => {
  const { naEtapa } = await import("../paginas/visao-geral/textos");
  it("usa o plural só para os anos iniciais e finais", () => {
    expect(naEtapa("anos finais")).toBe("nos anos finais");
    expect(naEtapa("ensino médio")).toBe("no ensino médio");
  });
});

describe("concentração dos alunos sem internet", async () => {
  const { concentracao } = await import("../componentes/graficos/calculos");
  const m = (municipio: number, alunos: number, semInternet: number) =>
    ({ municipio, municipio_nome: `M${municipio}`, alunos, alunos_sem_internet: semInternet }) as Parameters<typeof concentracao>[0][number];
  it("compara com a concentração de todos os alunos e aponta a maior proporção", () => {
    const c = concentracao([m(1, 1000, 200), m(2, 400, 300), m(3, 100, 90), m(4, 100, 10)]);
    expect(c.metade).toBe(1); // 300 de 600 já é metade
    expect(c.metadeDosAlunos).toBe(1); // 1000 de 1600
    expect(c.maiorProporcao?.municipio).toBe(2); // 75% sem internet
  });
});

describe("evolução comparada ao Brasil", async () => {
  const { leituraDaEvolucao, pontos } = await import("../paginas/visao-geral/textos");
  const serie = (pares: [number, number][]) => pares.map(([ano, ideb]) => ({ ano, ideb }));
  const brasil = serie([
    [2019, 5.7],
    [2021, 5.8],
    [2023, 6.0],
  ]);

  it("abaixo em todas as edições, com a distância diminuindo", () => {
    const l = leituraDaEvolucao(
      "Pernambuco",
      serie([
        [2019, 5.0],
        [2021, 5.2],
        [2023, 5.6],
      ]),
      brasil,
    );
    expect(l.titulo).toBe("Pernambuco ficou abaixo do Brasil em todas as edições desde 2019, mas a distância caiu de 0,7 para 0,4 ponto");
    expect(l.texto).toBe("De 2019 a 2023, o IDEB de Pernambuco foi de 5,0 para 5,6 (+0,6); o do Brasil, de 5,7 para 6,0 (+0,3).");
  });

  it("aponta a edição em que o recorte passou o Brasil", () => {
    const l = leituraDaEvolucao(
      "Ceará",
      serie([
        [2019, 5.5],
        [2021, 5.9],
        [2023, 6.4],
      ]),
      brasil,
    );
    expect(l.titulo).toBe("O Ceará está acima do Brasil desde 2021");
  });

  it("troca de lado na própria edição: pela primeira vez, ou de novo", () => {
    expect(
      leituraDaEvolucao(
        "Distrito Federal",
        serie([
          [2019, 5.5],
          [2021, 5.7],
          [2023, 6.2],
        ]),
        brasil,
      ).titulo,
    ).toBe("O Distrito Federal ficou acima do Brasil em 2023, pela primeira vez desde 2019");
    expect(
      leituraDaEvolucao(
        "Distrito Federal",
        serie([
          [2019, 5.9],
          [2021, 5.7],
          [2023, 6.2],
        ]),
        brasil,
      ).titulo,
    ).toBe("O Distrito Federal voltou a ficar acima do Brasil em 2023");
  });

  it("no Brasil, descreve a série e as quedas", () => {
    const l = leituraDaEvolucao(
      "Brasil",
      serie([
        [2017, 5.5],
        [2019, 5.7],
        [2021, 5.5],
        [2023, 6.0],
      ]),
      null,
    );
    expect(l.titulo).toBe("O IDEB do Brasil foi de 5,5 para 6,0 de 2017 a 2023");
    expect(l.texto).toBe("Caiu em 2021; nas outras edições, subiu ou se manteve.");
  });

  it("concorda ponto com o número", () => {
    expect(pontos(0.4)).toBe("0,4 ponto");
    expect(pontos(-2.1)).toBe("2,1 pontos");
  });
});

describe("faixas do mapa", async () => {
  const { faixasDoMapa } = await import("../paginas/visao-geral/mapa");
  it("usa os sextis do recorte para as seis cores terem municípios", () => {
    const idebs = Array.from({ length: 60 }, (_, i) => 4 + i * 0.05);
    const f = faixasDoMapa(idebs);
    expect(f.cortes).toHaveLength(5);
    expect(f.rotulos[0]).toBe(`< ${numero(f.cortes[0], 1)}`);
  });
  it("com poucos municípios, faixas fixas", () => {
    expect(faixasDoMapa([5, 6, 7]).cortes).toEqual([5.0, 5.5, 6.0, 6.5, 7.0]);
  });
});

describe("ponto mais próximo do cursor", async () => {
  const { maisProximo, circulos } = await import("../componentes/graficos/pontos");
  const pts = [
    { cx: 10, cy: 10, id: "a" },
    { cx: 30, cy: 10, id: "b" },
  ];
  it("acha o mais perto dentro do limite e ignora os longe demais", () => {
    expect(maisProximo(pts, 27, 12)?.id).toBe("b");
    expect(maisProximo(pts, 200, 200)).toBeNull();
  });
  it("desenha todos os pontos num caminho só", () => {
    expect(circulos(pts, 2).match(/M/g)).toHaveLength(2);
  });
});

describe("comparação entre as UFs", async () => {
  const { leituraDasUfs } = await import("../paginas/visao-geral/textos");
  const ufs = [
    { sigla: "CE", nome: "Ceará", ideb: 7.2, anterior: 6.9 },
    { sigla: "SP", nome: "São Paulo", ideb: 6.9, anterior: 6.8 },
    { sigla: "PE", nome: "Pernambuco", ideb: 5.8, anterior: 5.3 },
    { sigla: "AP", nome: "Amapá", ideb: 4.8, anterior: 4.9 },
  ];

  it("diz a distância até a primeira, sem repetir a posição da manchete", () => {
    const l = leituraDasUfs("Pernambuco", "PE", ufs, 6.1, 2023);
    expect(l.titulo).toBe("Pernambuco está a 1,4 ponto do Ceará, a UF com maior IDEB");
    expect(l.texto).toBe("Desde 2023, Pernambuco subiu 0,5 ponto: mais que todas as outras UFs. Logo acima está São Paulo (6,9); logo abaixo, o Amapá (4,8).");
  });

  it("quando todas sobem, diz todas", () => {
    const todas = ufs.map((u) => ({ ...u, anterior: u.ideb - 0.2 }));
    expect(leituraDasUfs("Brasil", null, todas, 6.1, 2023).texto).toMatch(/^Desde 2023, todas as 4 UFs subiram o IDEB\./);
  });

  it("não repete a variação quando a manchete já a deu", () => {
    expect(leituraDasUfs("Pernambuco", "PE", ufs, 6.1, 2023, true).texto).toBe("Logo acima está São Paulo (6,9); logo abaixo, o Amapá (4,8).");
  });

  it("para a primeira, a distância até a última", () => {
    expect(leituraDasUfs("Ceará", "CE", ufs, 6.1, 2023).titulo).toBe("A UF com menor IDEB, o Amapá, está 2,4 pontos abaixo do Ceará");
  });

  it("no Brasil, a distância entre a primeira e a última", () => {
    expect(leituraDasUfs("Brasil", null, ufs, 6.1, 2023).titulo).toBe("2,4 pontos separam a UF com maior IDEB, o Ceará, da com menor, o Amapá");
  });
});

describe("o que cada edição permite", async () => {
  const { descricaoDaEdicao } = await import("../filtros");
  it("diz o que falta nas edições antigas", () => {
    expect(descricaoDaEdicao(2025)).toBe("A mais recente; todas as análises");
    expect(descricaoDaEdicao(2021)).toContain("pandemia");
    expect(descricaoDaEdicao(2019)).toBe("Sem Censo Escolar: sem internet e matrículas");
    expect(descricaoDaEdicao(2005)).toBe("Sem Censo Escolar; ensino médio só por estado");
  });
});
