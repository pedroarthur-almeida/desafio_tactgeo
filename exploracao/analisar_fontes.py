"""
Análise exploratória das fontes de dados (etapa 2).

Lê os arquivos baixados por `baixar_fontes.py` e imprime um relatório com:
  - estrutura de cada fonte (linhas, colunas, anos disponíveis);
  - problemas de qualidade (ausentes, marcadores especiais, duplicatas,
    divergências entre fontes);
  - testes das perguntas que o dashboard pretende responder.

Os números citados em docs/dados.md saem deste script.

Uso (a partir da raiz do repositório):
    python exploracao/analisar_fontes.py
"""

import io
import json
import re
import zipfile

import numpy as np
import pandas as pd
from caminhos import RAW

EDICAO_IDEB = 2025
ETAPAS_IDEB = ("anos_iniciais", "anos_finais", "ensino_medio")
REDES_PUBLICAS = (1, 2, 3)  # TP_DEPENDENCIA: 1 Federal, 2 Estadual, 3 Municipal (4 Privada)


def titulo(texto: str) -> None:
    print(f"\n{'=' * 78}\n{texto}\n{'=' * 78}")


# ---------------------------------------------------------------------------
# Leitura
# ---------------------------------------------------------------------------
def ler_ideb_bruto(etapa: str) -> pd.DataFrame:
    """Lê a planilha como texto, sem nenhum tratamento."""
    z = zipfile.ZipFile(RAW / "inep" / "ideb" / f"ideb_municipios_{etapa}_{EDICAO_IDEB}.zip")
    nome = next(n for n in z.namelist() if n.endswith(".xlsx"))
    bruto = pd.read_excel(io.BytesIO(z.read(nome)), header=None, dtype=str)
    linha_cabecalho = bruto.index[bruto[0].astype(str).str.strip().eq("SG_UF")][0]
    df = bruto.iloc[linha_cabecalho + 1 :].copy()
    df.columns = bruto.iloc[linha_cabecalho].tolist()
    df.attrs["linha_cabecalho"] = int(linha_cabecalho)
    df.attrs["linhas_totais"] = len(bruto)
    return df


def ideb_numerico(df: pd.DataFrame) -> pd.DataFrame:
    """Mantém só linhas de município e converte valores.

    Vírgula decimal vira ponto; o asterisco de nota de rodapé grudado no número
    é removido; marcadores de ausência ("-", "ND", "ND*", ...) viram NaN.
    """
    d = df[df["CO_MUNICIPIO"].astype(str).str.fullmatch(r"\d{7}")].copy()
    for c in d.columns[4:]:
        texto = (
            d[c].str.replace(",", ".", regex=False).str.replace(r"^(\d+(?:\.\d+)?)\*+$", r"\1", regex=True)
        )
        d[c] = pd.to_numeric(texto, errors="coerce")
    d["CO_MUNICIPIO"] = d["CO_MUNICIPIO"].astype(int)
    return d


def ler_municipios_ibge() -> pd.DataFrame:
    dados = json.loads((RAW / "ibge" / "localidades_municipios.json").read_text(encoding="utf-8"))
    linhas = []
    for m in dados:
        uf = m["regiao-imediata"]["regiao-intermediaria"]["UF"]
        linhas.append(
            {
                "codigo": m["id"],
                "nome": m["nome"],
                "uf": uf["sigla"],
                "regiao": uf["regiao"]["sigla"],
                "tem_microrregiao": m.get("microrregiao") is not None,
            }
        )
    return pd.DataFrame(linhas)


def ler_sidra(nome: str) -> pd.DataFrame:
    partes = []
    for arquivo in sorted((RAW / "ibge" / "sidra" / nome).glob("*.json")):
        conteudo = json.loads(arquivo.read_text(encoding="utf-8"))
        partes.append(pd.DataFrame(conteudo[1:]))  # a primeira linha é o cabeçalho descritivo
    df = pd.concat(partes, ignore_index=True)
    df["codigo"] = df["D1C"].astype(int)
    df["ano"] = df["D3C"].astype(int)
    df["valor"] = pd.to_numeric(df["V"], errors="coerce")
    return df


def ler_censo_escola_2025(colunas: list[str]) -> pd.DataFrame:
    z = zipfile.ZipFile(RAW / "inep" / "censo_escolar" / "microdados_censo_escolar_2025.zip")
    nome = next(n for n in z.namelist() if "Tabela_Escola" in n)
    return pd.read_csv(z.open(nome), sep=";", encoding="latin-1", usecols=colunas)


def ler_censo_tabela_2025(tabela: str, colunas: list[str]) -> pd.DataFrame:
    z = zipfile.ZipFile(RAW / "inep" / "censo_escolar" / "microdados_censo_escolar_2025.zip")
    nome = next(n for n in z.namelist() if tabela in n and n.endswith(".csv"))
    return pd.read_csv(z.open(nome), sep=";", encoding="latin-1", usecols=colunas)


def ler_censo_2024(colunas: list[str]) -> pd.DataFrame:
    z = zipfile.ZipFile(RAW / "inep" / "censo_escolar" / "microdados_censo_escolar_2024.zip")
    nome = next(n for n in z.namelist() if n.endswith("microdados_ed_basica_2024.csv"))
    return pd.read_csv(z.open(nome), sep=";", encoding="latin-1", usecols=colunas, low_memory=False)


# ---------------------------------------------------------------------------
# Análises
# ---------------------------------------------------------------------------
def analisar_ideb(municipios: pd.DataFrame) -> dict[str, pd.DataFrame]:
    titulo(f"INEP – IDEB (edição {EDICAO_IDEB})")
    codigos_ibge = set(municipios["codigo"])
    nomes_ibge = municipios.set_index("codigo")["nome"]
    numericos = {}
    for etapa in ETAPAS_IDEB:
        bruto = ler_ideb_bruto(etapa)
        municipais = bruto[bruto["CO_MUNICIPIO"].astype(str).str.fullmatch(r"\d{7}")]
        rodape = len(bruto) - len(municipais)
        anos = sorted({int(a) for c in bruto.columns for a in re.findall(r"(20\d\d)", str(c))})
        anos_meta = sorted({int(c[-4:]) for c in bruto.columns if str(c).startswith("VL_PROJECAO_")})
        valores = pd.Series(municipais.iloc[:, 4:].to_numpy().ravel())
        convertidos = pd.to_numeric(valores, errors="coerce")
        texto = valores[convertidos.isna() & valores.notna()]
        com_virgula = texto[texto.str.fullmatch(r"\d+,\d+")]
        com_asterisco = texto[texto.str.fullmatch(r"\d+(?:,\d+)?\*+")]
        marcadores = texto[~texto.str.fullmatch(r"\d+(?:,\d+)?\**")].value_counts().to_dict()

        print(f"\n[{etapa}]")
        print(
            f"  cabeçalho na linha {bruto.attrs['linha_cabecalho'] + 1} da planilha; "
            f"{len(municipais)} linhas de dados; {rodape} linhas de rodapé/vazias"
        )
        print(f"  colunas: {bruto.shape[1]} | anos: {anos[0]}–{anos[-1]} | metas: {anos_meta}")
        print(f"  redes: {municipais['REDE'].value_counts().to_dict()}")
        print(f"  marcadores de ausência: {marcadores}")
        print(f"  números escritos como texto com vírgula: {len(com_virgula)}")
        print(f"  números com asterisco de nota de rodapé (ex.: '195,00*'): {len(com_asterisco)}")
        print(f"  duplicatas (município, rede): {municipais.duplicated(['CO_MUNICIPIO', 'REDE']).sum()}")

        d = ideb_numerico(bruto)
        codigos = set(d["CO_MUNICIPIO"])
        sem_ideb = municipios[municipios["codigo"].isin(codigos_ibge - codigos)]
        nomes = d.drop_duplicates("CO_MUNICIPIO").set_index("CO_MUNICIPIO")["NO_MUNICIPIO"].str.strip()
        divergentes = nomes[nomes != nomes_ibge.reindex(nomes.index)]
        print(
            f"  municípios: {len(codigos)} | fora do IBGE: {sorted(codigos - codigos_ibge)} | "
            f"IBGE sem IDEB: {len(sem_ideb)} {sem_ideb[['nome', 'uf']].values.tolist()}"
        )
        print(
            f"  nomes diferentes do IBGE: {len(divergentes)} "
            f"{[(n, nomes_ibge[c]) for c, n in divergentes.items()]}"
        )
        print(
            f"  IDEB {EDICAO_IDEB}: mín {d[f'VL_OBSERVADO_{EDICAO_IDEB}'].min()} "
            f"máx {d[f'VL_OBSERVADO_{EDICAO_IDEB}'].max()}"
        )
        numericos[etapa] = d
    return numericos


def analisar_ibge(municipios: pd.DataFrame) -> dict[str, pd.DataFrame]:
    titulo("IBGE – Localidades, SIDRA e Malhas")
    sem_micro = municipios[~municipios["tem_microrregiao"]]
    print(
        f"\nmunicípios: {len(municipios)} | sem microrregião: {sem_micro[['codigo', 'nome', 'uf']].values.tolist()}"
    )
    codigos = set(municipios["codigo"])
    series = {}
    for nome in ("populacao_estimada", "populacao_censo_2022", "pib"):
        s = ler_sidra(nome)
        ausentes = s[s["valor"].isna()]
        print(f"\n[SIDRA {nome}] {len(s)} linhas | anos: {sorted(int(a) for a in s['ano'].unique())}")
        print(
            f"  valores não numéricos: {ausentes['V'].value_counts().to_dict()} | "
            f"duplicatas (município, ano): {s.duplicated(['codigo', 'ano']).sum()} | "
            f"códigos fora do IBGE: {sorted(set(s['codigo']) - codigos)}"
        )
        series[nome] = s
    malha = json.loads((RAW / "ibge" / "malha_municipios_br.geojson").read_text(encoding="utf-8"))
    na_malha = {int(f["properties"]["codarea"]) for f in malha["features"]}
    tamanho = (RAW / "ibge" / "malha_municipios_br.geojson").stat().st_size / 1e6
    print(
        f"\n[Malha] {len(na_malha)} municípios, {tamanho:.1f} MB | "
        f"propriedades: {list(malha['features'][0]['properties'])} | sem contorno: {sorted(codigos - na_malha)}"
    )
    return series


def analisar_censo() -> pd.DataFrame:
    titulo("INEP – Microdados do Censo Escolar")
    infra = [
        "IN_INTERNET_ALUNOS",
        "IN_BIBLIOTECA_SALA_LEITURA",
        "IN_LABORATORIO_CIENCIAS",
        "IN_QUADRA_ESPORTES",
        "IN_AGUA_POTAVEL",
        "IN_ESGOTO_INEXISTENTE",
    ]

    # 2024: um arquivo único com tudo
    c24 = ler_censo_2024(
        [
            "CO_ENTIDADE",
            "TP_SITUACAO_FUNCIONAMENTO",
            "QT_MAT_BAS",
            "QT_MAT_INF",
            "QT_MAT_FUND",
            "QT_MAT_MED",
            "QT_MAT_PROF",
            "QT_MAT_EJA",
        ]
    )
    ativas24 = c24[c24["TP_SITUACAO_FUNCIONAMENTO"] == 1]
    soma_etapas = (
        ativas24[["QT_MAT_INF", "QT_MAT_FUND", "QT_MAT_MED", "QT_MAT_PROF", "QT_MAT_EJA"]]
        .fillna(0)
        .sum(axis=1)
    )
    print("\n[2024 – arquivo único]")
    print(
        f"  escolas: {len(c24)} | duplicadas: {c24['CO_ENTIDADE'].duplicated().sum()} | "
        f"situação: {c24['TP_SITUACAO_FUNCIONAMENTO'].value_counts().to_dict()}"
    )
    print(
        f"  ativas com matrícula vazia: {ativas24['QT_MAT_BAS'].isna().sum()} | "
        f"total de matrículas: {int(ativas24['QT_MAT_BAS'].sum()):,}"
    )
    print(
        f"  soma das etapas maior que o total oficial: {(soma_etapas > ativas24['QT_MAT_BAS']).sum()} escolas"
    )

    # 2025: tabelas separadas por tema
    esc = ler_censo_escola_2025(
        ["CO_ENTIDADE", "CO_MUNICIPIO", "TP_DEPENDENCIA", "TP_SITUACAO_FUNCIONAMENTO"] + infra
    )
    mat = ler_censo_tabela_2025("Tabela_Matricula", ["CO_ENTIDADE", "TP_DEPENDENCIA", "QT_MAT_BAS"])
    ativas = esc[esc["TP_SITUACAO_FUNCIONAMENTO"] == 1]
    print("\n[2025 – tabelas por tema]")
    print(f"  escolas: {len(esc)} | situação: {esc['TP_SITUACAO_FUNCIONAMENTO'].value_counts().to_dict()}")
    print(
        f"  tabela de matrículas: {len(mat)} linhas | sem escola correspondente: "
        f"{len(set(mat['CO_ENTIDADE']) - set(esc['CO_ENTIDADE']))} | "
        f"escolas ativas sem linha de matrícula: {len(set(ativas['CO_ENTIDADE']) - set(mat['CO_ENTIDADE']))}"
    )
    print(f"  total de matrículas: {int(mat['QT_MAT_BAS'].sum()):,}")
    print(f"  nulos na infraestrutura (ativas): {int(ativas[infra].isna().sum().sum())}")
    return esc, mat


def testar_perguntas(ideb: dict, sidra: dict, esc: pd.DataFrame, mat: pd.DataFrame) -> None:
    titulo("Perguntas do dashboard: os dados respondem?")
    ano = EDICAO_IDEB

    print("\n1) Evolução do IDEB (rede Pública, mediana dos municípios):")
    for etapa, d in ideb.items():
        p = d[d["REDE"] == "Pública"]
        anos = sorted({int(c[-4:]) for c in d.columns if c.startswith("VL_OBSERVADO_")})
        print(f"   {etapa}: " + ", ".join(f"{a}={p[f'VL_OBSERVADO_{a}'].median():.1f}" for a in anos))

    print("\n2) Municípios que atingiram a meta de 2021 (rede Pública):")
    for etapa, d in ideb.items():
        p = d[(d["REDE"] == "Pública") & d["VL_OBSERVADO_2021"].notna() & d["VL_PROJECAO_2021"].notna()]
        print(f"   {etapa}: {(p['VL_OBSERVADO_2021'] >= p['VL_PROJECAO_2021']).mean():.0%} de {len(p)}")

    print(f"\n3) Queda ao longo da trajetória escolar ({ano}, rede Pública, mediana):")
    print(
        "   "
        + " → ".join(
            f"{e}={d[d['REDE'] == 'Pública'][f'VL_OBSERVADO_{ano}'].median():.1f}" for e, d in ideb.items()
        )
    )

    pib = sidra["pib"].query("ano == 2022").set_index("codigo")["valor"] * 1000  # mil reais -> reais
    pop = sidra["populacao_censo_2022"].set_index("codigo")["valor"]
    pib_pc = (pib / pop).rename("pib_pc")
    ai = ideb["anos_iniciais"]
    ideb_ai = ai[ai["REDE"] == "Pública"].set_index("CO_MUNICIPIO")[f"VL_OBSERVADO_{ano}"].rename("ideb_ai")
    base = pd.concat([ideb_ai, np.log(pib_pc)], axis=1, join="inner").dropna()
    print(
        f"\n4) Correlação log(PIB per capita 2022) × IDEB anos iniciais {ano}: r = {base.corr().iloc[0, 1]:.2f} (n = {len(base)})"
    )

    infra = [
        "IN_INTERNET_ALUNOS",
        "IN_BIBLIOTECA_SALA_LEITURA",
        "IN_LABORATORIO_CIENCIAS",
        "IN_QUADRA_ESPORTES",
    ]
    pub = esc[(esc["TP_SITUACAO_FUNCIONAMENTO"] == 1) & esc["TP_DEPENDENCIA"].isin(REDES_PUBLICAS)]
    por_mun = pub.groupby("CO_MUNICIPIO")[infra].mean().join(ideb_ai, how="inner")
    print(f"\n5) Correlação (% de escolas públicas com o recurso) × IDEB anos iniciais {ano}:")
    print("   " + ", ".join(f"{c}={r:.2f}" for c, r in por_mun.corr()["ideb_ai"].drop("ideb_ai").items()))
    print(
        "   % das escolas públicas com o recurso (Brasil): "
        + ", ".join(f"{c}={pub[c].mean():.1%}" for c in infra)
    )

    print("\n6) Matrículas 2025 por rede:")
    redes = {1: "Federal", 2: "Estadual", 3: "Municipal", 4: "Privada"}
    part = mat.groupby("TP_DEPENDENCIA")["QT_MAT_BAS"].sum() / mat["QT_MAT_BAS"].sum()
    print("   " + ", ".join(f"{redes[k]}={v:.1%}" for k, v in part.items()))

    print(f"\nAtenção) IDEB {ano} ≥ 9 (rede Pública, anos iniciais) por UF:")
    altos = ai[(ai["REDE"] == "Pública") & (ai[f"VL_OBSERVADO_{ano}"] >= 9)]
    print(f"   {altos['SG_UF'].value_counts().to_dict()}")
    # Só a rede Pública, para não contar o mesmo município duas vezes
    # (Municipal e Pública costumam ter valores iguais).
    publica = ai[ai["REDE"] == "Pública"]
    variacao = (publica[f"VL_OBSERVADO_{ano}"] - publica["VL_OBSERVADO_2023"]).abs()
    print(f"   municípios (rede Pública) com variação ≥ 2 pontos entre 2023 e {ano}: {(variacao >= 2).sum()}")


def analisar_ideb_agregado(ideb_municipal: dict[str, pd.DataFrame]) -> None:
    titulo(f"INEP – IDEB oficial por região/UF (edição {EDICAO_IDEB})")
    z = zipfile.ZipFile(RAW / "inep" / "ideb" / f"ideb_regioes_ufs_{EDICAO_IDEB}.zip")
    nome = next(n for n in z.namelist() if n.endswith(".xlsx"))
    planilha = pd.ExcelFile(io.BytesIO(z.read(nome)))
    print(f"\nabas: {planilha.sheet_names}")
    bruto = pd.read_excel(planilha, sheet_name=planilha.sheet_names[0], header=None, dtype=str)
    linha_codigos = bruto.index[bruto.iloc[:, 2].astype(str).str.startswith("VL_APROVACAO")][0]
    df = bruto.iloc[linha_codigos + 1 :].copy()
    df.columns = ["LOCAL", "REDE"] + bruto.iloc[linha_codigos, 2:].tolist()
    df = df[df["REDE"].notna()]
    print(f"localidades (nome por extenso, sem código): {df['LOCAL'].unique().tolist()}")
    print(f"rótulos de rede (com notas de rodapé no texto): {sorted(df['REDE'].unique().tolist())}")

    df["REDE_LIMPA"] = df["REDE"].str.replace(r"\s*\(\d+\)", "", regex=True).str.strip()
    oficial = df[(df["LOCAL"] == "Pernambuco") & (df["REDE_LIMPA"] == "Pública")][
        f"VL_OBSERVADO_{EDICAO_IDEB}"
    ]
    ai = ideb_municipal["anos_iniciais"]
    pe = ai[(ai["SG_UF"] == "PE") & (ai["REDE"] == "Pública")][f"VL_OBSERVADO_{EDICAO_IDEB}"]
    print(
        f"\nPernambuco, anos iniciais, rede Pública, {EDICAO_IDEB}: oficial = {oficial.iloc[0]} | "
        f"média dos municípios = {pe.mean():.2f} | mediana = {pe.median():.2f}"
    )


def main() -> None:
    pd.set_option("display.width", 200)
    municipios = ler_municipios_ibge()
    ideb = analisar_ideb(municipios)
    analisar_ideb_agregado(ideb)
    sidra = analisar_ibge(municipios)
    esc, mat = analisar_censo()
    testar_perguntas(ideb, sidra, esc, mat)


if __name__ == "__main__":
    main()
