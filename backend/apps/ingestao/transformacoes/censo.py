"""
Transformações dos microdados do Censo Escolar (INEP).

Dois layouts de origem, com a mesma saída (uma linha por escola em atividade):
- até 2024: um único CSV (microdados_ed_basica_<ano>.csv);
- a partir de 2025: tabelas por tema (Tabela_Escola, Tabela_Matricula,
  Tabela_Docente, Tabela_Turma), ligadas pelo código da escola.

As colunas são escolhidas pelo nome, nunca pela posição: o número de colunas
muda a cada ano (370 em 2021, 426 em 2024). Ver docs/dados.md.
"""

import zipfile
from pathlib import Path

import pandas as pd

from apps.educacao.choices import Dependencia, Rede

CODIFICACAO = "latin-1"
SEPARADOR = ";"
SITUACAO_EM_ATIVIDADE = 1

CADASTRO = ["CO_ENTIDADE", "NO_ENTIDADE", "CO_MUNICIPIO", "TP_DEPENDENCIA", "TP_LOCALIZACAO"]
SITUACAO = ["TP_SITUACAO_FUNCIONAMENTO"]
MATRICULAS = ["QT_MAT_BAS", "QT_MAT_INF", "QT_MAT_FUND", "QT_MAT_MED", "QT_MAT_EJA", "QT_MAT_PROF"]
DOCENTES = ["QT_DOC_BAS"]
TURMAS = ["QT_TUR_BAS"]
INFRAESTRUTURA = [
    "IN_INTERNET",
    "IN_INTERNET_ALUNOS",
    "IN_BIBLIOTECA_SALA_LEITURA",
    "IN_LABORATORIO_INFORMATICA",
    "IN_LABORATORIO_CIENCIAS",
    "IN_QUADRA_ESPORTES",
    "IN_AGUA_POTAVEL",
    "IN_ENERGIA_INEXISTENTE",
    "IN_ESGOTO_INEXISTENTE",
    "IN_ACESSIBILIDADE_INEXISTENTE",
    "IN_ALIMENTACAO",
]

# Coluna da fonte -> coluna do model CensoEscola.
NOMES = {
    "CO_ENTIDADE": "escola_id",
    "NO_ENTIDADE": "nome",
    "CO_MUNICIPIO": "municipio_id",
    "TP_DEPENDENCIA": "dependencia",
    "TP_LOCALIZACAO": "localizacao",
    "QT_MAT_BAS": "matriculas",
    "QT_MAT_INF": "matriculas_infantil",
    "QT_MAT_FUND": "matriculas_fundamental",
    "QT_MAT_MED": "matriculas_medio",
    "QT_MAT_EJA": "matriculas_eja",
    "QT_MAT_PROF": "matriculas_profissional",
    "QT_DOC_BAS": "docentes",
    "QT_TUR_BAS": "turmas",
    "IN_INTERNET": "tem_internet",
    "IN_INTERNET_ALUNOS": "tem_internet_alunos",
    "IN_BIBLIOTECA_SALA_LEITURA": "tem_biblioteca",
    "IN_LABORATORIO_INFORMATICA": "tem_laboratorio_informatica",
    "IN_LABORATORIO_CIENCIAS": "tem_laboratorio_ciencias",
    "IN_QUADRA_ESPORTES": "tem_quadra",
    "IN_AGUA_POTAVEL": "tem_agua_potavel",
    "IN_ALIMENTACAO": "tem_alimentacao",
}
# Indicadores "inexistente" da fonte, invertidos para ficarem no positivo.
INVERTIDOS = {
    "IN_ENERGIA_INEXISTENTE": "tem_energia",
    "IN_ESGOTO_INEXISTENTE": "tem_esgoto",
    "IN_ACESSIBILIDADE_INEXISTENTE": "tem_acessibilidade",
}
COLUNAS_INFRAESTRUTURA = [NOMES.get(c) or INVERTIDOS[c] for c in INFRAESTRUTURA]
COLUNAS_QUANTIDADE = [NOMES[c] for c in MATRICULAS + DOCENTES + TURMAS]

REDE_DA_DEPENDENCIA = {
    Dependencia.FEDERAL: Rede.FEDERAL,
    Dependencia.ESTADUAL: Rede.ESTADUAL,
    Dependencia.MUNICIPAL: Rede.MUNICIPAL,
    Dependencia.PRIVADA: Rede.PRIVADA,
}
# Infraestrutura no resumo: coluna da escola -> coluna de contagem do resumo.
RECURSOS_DO_RESUMO = {
    "tem_internet_alunos": "escolas_com_internet_alunos",
    "tem_biblioteca": "escolas_com_biblioteca",
    "tem_laboratorio_informatica": "escolas_com_laboratorio_informatica",
    "tem_laboratorio_ciencias": "escolas_com_laboratorio_ciencias",
    "tem_quadra": "escolas_com_quadra",
    "tem_agua_potavel": "escolas_com_agua_potavel",
    "tem_esgoto": "escolas_com_esgoto",
    "tem_acessibilidade": "escolas_com_acessibilidade",
}


def _ler_csv(arquivo_zip: zipfile.ZipFile, nome: str, colunas: list[str]) -> pd.DataFrame:
    with arquivo_zip.open(nome) as arquivo:
        return pd.read_csv(arquivo, sep=SEPARADOR, encoding=CODIFICACAO, usecols=colunas, low_memory=False)


def _achar(nomes: list[str], trecho: str) -> str:
    candidatos = [n for n in nomes if trecho.lower() in n.lower() and n.lower().endswith(".csv")]
    if len(candidatos) != 1:
        raise ValueError(f"Esperado 1 arquivo contendo '{trecho}' no zip; encontrados: {candidatos}")
    return candidatos[0]


def ler_microdados(caminho_zip: Path) -> pd.DataFrame:
    """Lê o .zip de um ano do Censo Escolar, em qualquer dos dois layouts."""
    with zipfile.ZipFile(caminho_zip) as z:
        nomes = z.namelist()
        if any("tabela_escola" in n.lower() for n in nomes):
            escolas = _ler_csv(z, _achar(nomes, "Tabela_Escola"), CADASTRO + SITUACAO + INFRAESTRUTURA)
            for trecho, colunas in (
                ("Tabela_Matricula", MATRICULAS),
                ("Tabela_Docente", DOCENTES),
                ("Tabela_Turma", TURMAS),
            ):
                tabela = _ler_csv(z, _achar(nomes, trecho), ["CO_ENTIDADE", *colunas])
                escolas = escolas.merge(tabela, on="CO_ENTIDADE", how="left", validate="one_to_one")
            return escolas
        arquivo = _achar(nomes, "microdados_ed_basica")
        return _ler_csv(z, arquivo, CADASTRO + SITUACAO + MATRICULAS + DOCENTES + TURMAS + INFRAESTRUTURA)


def escolas_em_atividade(bruto: pd.DataFrame, ano: int) -> pd.DataFrame:
    """
    Microdados (qualquer layout) -> uma linha por escola em atividade, com os
    nomes de coluna do model e a infraestrutura no positivo.

    Escolas paralisadas ou extintas não têm dados de matrícula e são deixadas
    de fora. Quantidades ausentes continuam nulas (nulo é diferente de zero).
    """
    ativas = bruto[bruto["TP_SITUACAO_FUNCIONAMENTO"] == SITUACAO_EM_ATIVIDADE]
    df = ativas.rename(columns=NOMES)
    for origem, destino in INVERTIDOS.items():
        df[destino] = 1 - df[origem]
    df = df.drop(columns=[*INVERTIDOS, "TP_SITUACAO_FUNCIONAMENTO"])
    df["ano"] = ano
    df["nome"] = df["nome"].astype(str).str.strip()
    for coluna in COLUNAS_QUANTIDADE:
        df[coluna] = df[coluna].astype("Int64")
    return df.reset_index(drop=True)


def resumo_por_municipio(escolas: pd.DataFrame) -> pd.DataFrame:
    """
    Escolas de um ano -> totais por município e rede, incluindo as linhas
    agregadas PUBLICA (federal + estadual + municipal) e TOTAL.

    Conta apenas escolas com matrícula na educação básica (critério oficial do
    INEP: 178.766 escolas em 2025). A matrícula total é a oficial (QT_MAT_BAS),
    e não a soma das etapas, porque um aluno pode estar em mais de uma etapa.
    """
    com_matricula = escolas[escolas["matriculas"].notna()].copy()
    com_matricula["rede"] = com_matricula["dependencia"].map(REDE_DA_DEPENDENCIA)

    def totalizar(grupo: pd.DataFrame, chaves: list[str]) -> pd.DataFrame:
        agregado = grupo.groupby(chaves).agg(
            escolas=("escola_id", "size"),
            **{coluna: (coluna, "sum") for coluna in COLUNAS_QUANTIDADE},
            **{destino: (origem, "sum") for origem, destino in RECURSOS_DO_RESUMO.items()},
        )
        return agregado.reset_index()

    por_rede = totalizar(com_matricula, ["municipio_id", "ano", "rede"])
    publicas = com_matricula[com_matricula["rede"] != Rede.PRIVADA]
    publica = totalizar(publicas, ["municipio_id", "ano"]).assign(rede=Rede.PUBLICA)
    total = totalizar(com_matricula, ["municipio_id", "ano"]).assign(rede=Rede.TOTAL)

    resumo = pd.concat([por_rede, publica, total], ignore_index=True)
    colunas_inteiras = ["escolas", *COLUNAS_QUANTIDADE, *RECURSOS_DO_RESUMO.values()]
    resumo[colunas_inteiras] = resumo[colunas_inteiras].fillna(0).astype("int64")
    return resumo
