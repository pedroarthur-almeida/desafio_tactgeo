/** As abas de análise: caminho, nome, descrição curta e ícone, para o menu e para "Como ler o painel". */

export interface Aba {
  caminho: string;
  rotulo: string;
  /** Linha curta sob o nome, no menu. */
  descricao: string;
  /** Caminho SVG do ícone, desenhado numa grade de 24 × 24. */
  icone: string;
}

export const ABAS: Aba[] = [
  { caminho: "/", rotulo: "Visão geral", descricao: "IDEB e posição entre as UFs", icone: "M3 12h4l3-8 4 16 3-8h4" },
  {
    caminho: "/aprendizagem",
    rotulo: "Aprendizagem",
    descricao: "Nota, aprovação, desigualdade",
    icone: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5",
  },
  { caminho: "/condicoes", rotulo: "Condições", descricao: "Internet, renda e matrículas", icone: "M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6" },
  {
    caminho: "/onde-agir",
    rotulo: "Onde agir",
    descricao: "Municípios com mais alertas",
    icone: "M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11zM12 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  },
  { caminho: "/explorar", rotulo: "Explorar", descricao: "Tabela de indicadores", icone: "M3 5h18M3 12h18M3 19h18M8 5v14" },
];
