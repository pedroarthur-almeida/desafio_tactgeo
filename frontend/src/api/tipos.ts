/** Tipos das respostas da API usadas pelo dashboard (ver docs/api.md). */

import type { FeatureCollection, MultiPolygon, Polygon } from "geojson";

export type Etapa = "AI" | "AF" | "EM";
export type Rede = "PUBLICA" | "MUNICIPAL" | "ESTADUAL" | "FEDERAL" | "PRIVADA" | "TOTAL";

export interface Paginado<T> {
  total: number;
  pagina: number;
  paginas: number;
  proxima: string | null;
  anterior: string | null;
  resultados: T[];
}

export interface UF {
  sigla: string;
  nome: string;
  codigo: number;
}

export interface IdebOficial {
  abrangencia: "BRASIL" | "REGIAO" | "UF";
  uf: string | null;
  regiao: string | null;
  etapa: Etapa;
  rede: Rede;
  ano: number;
  ideb: number | null;
}

export interface Resumo {
  recorte: { abrangencia: "BRASIL" | "UF" | "MUNICIPIO"; codigo: number | null; nome: string; uf: string | null };
  censo: {
    ano: number | null;
    escolas: number | null;
    matriculas: number | null;
    matriculas_variacao_percentual: number | null;
    alunos_publica_sem_internet: { alunos: number; sem_internet: number; percentual: number | null };
  };
  populacao: { ano: number | null; valor: number | null };
  pib_per_capita: { ano: number | null; valor: number | null };
}

export interface Par {
  municipio: number;
  municipio_nome: string;
  ideb: number;
}

export interface LinhaMunicipio {
  municipio: number;
  municipio_nome: string;
  uf: string;
  ideb: number;
  ideb_anterior: number | null;
  variacao: number | null;
  variacao_atipica: boolean;
  nota_media: number | null;
  rendimento: number | null;
  aprova_sem_aprender: boolean | null;
  populacao: number | null;
  pib_per_capita: number | null;
  alunos: number | null;
  alunos_sem_internet: number | null;
  variacao_matriculas_regulares: number | null;
  ideb_esperado_na_uf: number | null;
  diferenca_do_esperado_na_uf: number | null;
  pares: Par[];
}

export interface TabelaMunicipios {
  parametros: {
    ano: number;
    etapa: Etapa;
    rede: Rede;
    ano_pib_per_capita: number | null;
    ano_censo: number | null;
    nota_quartil_inferior: number | null;
    rendimento_quase_total: number;
  };
  municipios: LinhaMunicipio[];
}

export interface Distribuicao {
  ano: number;
  n: number;
  p10: number;
  mediana: number;
  p90: number;
  amplitude: number;
}

export interface Desigualdade {
  recorte: Distribuicao[];
  brasil: Distribuicao[];
  municipios: { municipio: number; municipio_nome: string; serie: Record<string, number> }[];
}

export type Contornos = FeatureCollection<Polygon | MultiPolygon, { codigo: number }>;

export interface LinhaTrajetoria {
  municipio: number;
  municipio_nome: string;
  uf: string;
  ano: number;
  posicao_anos_iniciais: number;
  posicao_anos_finais: number;
  diferencas: Record<string, number>;
  perdas_recentes: number;
  edicoes_recentes: number;
  recorrente: boolean;
}

export interface Trajetoria {
  parametros: { rede: Rede; uf: string | null; edicoes: number[]; perda_relevante: number; minimo_de_perdas: number };
  municipios: LinhaTrajetoria[];
}
