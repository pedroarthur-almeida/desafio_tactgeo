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
  /** Componentes do IDEB: nota média padronizada do SAEB (0 a 10) e indicador de rendimento (0 a 1). */
  nota_media_padronizada?: number | null;
  indicador_rendimento?: number | null;
}

/** /status/: quando cada fonte foi carregada (nulo: ainda não foi) e quais estão carregando agora. */
export interface StatusDaCarga {
  api: string;
  banco: string;
  ultima_atualizacao: Record<string, string | null>;
  em_andamento: string[];
}

export interface Resumo {
  recorte: { abrangencia: "BRASIL" | "UF" | "MUNICIPIO"; codigo: number | null; nome: string; uf: string | null };
  censo: {
    ano: number | null;
    escolas: number | null;
    matriculas: number | null;
    matriculas_variacao_percentual: number | null;
    /** IN_INTERNET_ALUNOS do Censo Escolar; `percentual_sem_conexao` é IN_INTERNET (sem internet nenhuma). */
    alunos_publica_sem_internet: { alunos: number; sem_internet: number; percentual: number | null; percentual_sem_conexao?: number | null };
    escolas_publicas_com_internet_alunos?: Record<string, number | null>;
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
  /** Só na linha de um município (consulta com `municipio`); a tabela do recorte vem sem. */
  pares?: Par[];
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

export type Contornos = FeatureCollection<Polygon | MultiPolygon, { codigo: number; nome: string; uf: string }>;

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

export interface PontoMatriculas {
  ano: number;
  infantil: number;
  fundamental: number;
  medio: number;
  eja: number;
  profissional: number;
  escolas: number;
  docentes: number;
  regular_publica: number;
  regular_privada: number;
}

export interface Porte {
  porte: string;
  rotulo: string;
  municipios: number;
  publica_inicial: number;
  publica_final: number;
  privada_inicial: number;
  privada_final: number;
  variacao_publica: number | null;
  variacao_privada: number | null;
  participacao_privada: number | null;
}

export interface MatriculasMunicipio {
  municipio: number;
  municipio_nome: string;
  populacao: number;
  porte: string;
  publica_inicial: number;
  publica_final: number;
  variacao_publica: number | null;
}

export interface EvolucaoMatriculas {
  parametros: { uf: string | null; ano_inicial: number; ano_final: number; ano_populacao_porte: number };
  serie: PontoMatriculas[];
  brasil: Pick<PontoMatriculas, "ano" | "regular_publica" | "regular_privada">[];
  portes: Porte[];
  municipios: MatriculasMunicipio[];
}

export interface IdebDoResumo {
  etapa: Etapa;
  rede: Rede;
  ano: number;
  ideb: number | null;
  ideb_anterior: number | null;
  variacao: number | null;
  ideb_2021: number | null;
  meta_2021: number | null;
}

export interface FichaMunicipio {
  municipio: { codigo: number; nome: string; uf: string; uf_nome: string; regiao: string };
  resumo: Resumo & { ideb: IdebDoResumo[] };
  comparacao: { uf: IdebDoResumo[]; brasil: IdebDoResumo[] };
  series: {
    ideb: { etapa: Etapa; ano: number; rede: Rede; ideb: number | null; meta: number | null }[];
    ideb_referencia: { abrangencia: "BRASIL" | "UF"; etapa: Etapa; rede: Rede; ano: number; ideb: number | null }[];
    censo: {
      ano: number;
      escolas: number;
      matriculas: number;
      matriculas_infantil: number;
      matriculas_fundamental: number;
      matriculas_medio: number;
      matriculas_eja: number;
    }[];
    populacao: { ano: number; populacao: number; fonte: string }[];
    pib: { ano: number; pib: number; pib_per_capita: number | null }[];
  };
}

export interface Cobertura {
  parametros: { ano: number; uf: string | null };
  total_municipios: number;
  minimo_para_distribuicao: number;
  combinacoes: { etapa: Etapa; rede: Rede; municipios: number }[];
}
