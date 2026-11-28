"""
Transformações das planilhas do IDEB (INEP).

Problemas tratados (detalhes em docs/dados.md):
- cabeçalho decorativo antes dos dados e notas de rodapé depois deles;
- formato "largo": um ano por coluna (VL_OBSERVADO_2005, ..., VL_OBSERVADO_2025);
- ausências escritas como texto ("-", "ND", "ND*", "ND***");
- números escritos como texto com vírgula ("200,40") ou com asterisco ("195,00*");
- planilhas oficiais: UF pelo nome (às vezes abreviado) e rede com chamadas de
  rodapé no texto ("Total (3)(4)").
"""

import io
import re

import pandas as pd

from apps.educacao.choices import Rede

from .comum import (
    fora_da_faixa,
    interpretar_valores,
    normalizar_texto,
    primeiro_motivo,
    remover_chamadas_de_rodape,
)

# Coluna do model -> modelo do nome da coluna na planilha.
INDICADORES = {
    "ideb": "VL_OBSERVADO_{ano}",
    "meta": "VL_PROJECAO_{ano}",
    "taxa_aprovacao": "VL_APROVACAO_{ano}_SI_4",
    "indicador_rendimento": "VL_INDICADOR_REND_{ano}",
    "nota_matematica": "VL_NOTA_MATEMATICA_{ano}",
    "nota_portugues": "VL_NOTA_PORTUGUES_{ano}",
    "nota_media_padronizada": "VL_NOTA_MEDIA_{ano}",
}
# Colunas onde aparecem os marcadores de ausência e o asterisco do SAEB.
COLUNAS_DO_SAEB = ["nota_matematica", "nota_portugues", "nota_media_padronizada", "ideb"]

# Casas decimais de cada coluna no banco (ver apps/educacao/models.py).
CASAS_DECIMAIS = {
    "ideb": 1,
    "meta": 1,
    "taxa_aprovacao": 1,
    "indicador_rendimento": 6,
    "nota_matematica": 2,
    "nota_portugues": 2,
    "nota_media_padronizada": 6,
}
# Faixas válidas (as mesmas das restrições do banco).
FAIXAS = {
    "ideb": (0, 10),
    "meta": (0, 10),
    "taxa_aprovacao": (0, 100),
    "indicador_rendimento": (0, 1),
    "nota_media_padronizada": (0, 10),
    "nota_matematica": (0, None),
    "nota_portugues": (0, None),
}

REDES = {
    "federal": Rede.FEDERAL,
    "estadual": Rede.ESTADUAL,
    "municipal": Rede.MUNICIPAL,
    "privada": Rede.PRIVADA,
    "publica": Rede.PUBLICA,
    "total": Rede.TOTAL,
}

# Nomes abreviados usados pelo INEP nas planilhas oficiais -> nome do IBGE.
ABREVIACOES_DE_UF = {
    "r. g. do norte": "rio grande do norte",
    "r. g. do sul": "rio grande do sul",
    "m. g. do sul": "mato grosso do sul",
}


def ler_planilha(conteudo: bytes, aba: int | str = 0) -> pd.DataFrame:
    """
    Lê uma planilha do IDEB como texto, a partir da linha dos códigos de coluna.

    A linha de cabeçalho é localizada pelo conteúdo (a que tem os códigos
    "VL_APROVACAO_..."), e não por posição fixa, para tolerar mudanças no
    cabeçalho decorativo entre edições. Nomes de coluna repetidos são
    corrigidos (ver `corrigir_colunas_repetidas`); as correções ficam em
    `df.attrs["correcoes_de_colunas"]`.
    """
    bruto = pd.read_excel(io.BytesIO(conteudo), sheet_name=aba, header=None, dtype=str)
    tem_codigo = bruto.apply(lambda linha: linha.astype(str).str.startswith("VL_APROVACAO").any(), axis=1)
    if not tem_codigo.any():
        raise ValueError("Linha de cabeçalho com os códigos VL_APROVACAO_... não encontrada.")
    linha = tem_codigo.idxmax()
    df = bruto.iloc[linha + 1 :].reset_index(drop=True)
    colunas = [str(c).strip() if pd.notna(c) else f"_coluna_{i}" for i, c in enumerate(bruto.iloc[linha])]
    colunas, completadas = completar_codigos_vazios(colunas, bruto.iloc[:linha])
    df.columns, correcoes = corrigir_colunas_repetidas(colunas)
    df.attrs["correcoes_de_colunas"] = completadas + correcoes
    return df


_COLUNA_COM_ANO = re.compile(r"^(VL_[A-Z_]+?)_(\d{4})(_.+)?$")


def corrigir_colunas_repetidas(colunas: list[str]) -> tuple[list[str], list[str]]:
    """
    Corrige nomes de coluna repetidos, usando o ano do bloco em que a coluna está.

    As colunas vêm em blocos por ano (..._2023, ..._2023, ..._2025, ...). Na
    planilha oficial de 2025 (anos iniciais, UFs), o rendimento de 2025 foi
    publicado com o nome VL_INDICADOR_REND_2023, repetindo o de 2023. A
    repetição é corrigida com o ano da coluna imediatamente anterior (o bloco
    a que ela pertence). A correção foi confirmada pela fórmula do IDEB
    (nota média × rendimento). Se não for possível corrigir, a leitura falha
    em vez de usar um valor errado.
    """
    vistas, corrigidas, correcoes = set(), [], []
    for i, nome in enumerate(colunas):
        if nome in vistas and (m := _COLUNA_COM_ANO.match(nome)) and i > 0:
            anterior = _COLUNA_COM_ANO.match(corrigidas[i - 1])
            if anterior and anterior.group(2) != m.group(2):
                novo = f"{m.group(1)}_{anterior.group(2)}{m.group(3) or ''}"
                if novo not in vistas:
                    correcoes.append(f"coluna {i}: {nome} -> {novo}")
                    nome = novo
        if nome in vistas:
            raise ValueError(f"Coluna repetida que não pôde ser corrigida: {nome} (posição {i}).")
        vistas.add(nome)
        corrigidas.append(nome)
    return corrigidas, correcoes


def completar_codigos_vazios(colunas: list[str], cabecalho: pd.DataFrame) -> tuple[list[str], list[str]]:
    """
    Completa o código de uma coluna que veio vazio na planilha.

    Na planilha oficial do Brasil de 2025 (aba dos anos finais), a célula com o
    código VL_OBSERVADO_2023 está vazia, embora os valores estejam publicados;
    sem o código, o Brasil ficava sem o IDEB de 2023 nos anos finais. O código é
    completado só quando a coluna está entre duas do mesmo tipo (VL_OBSERVADO_2021
    e VL_OBSERVADO_2025) e o cabeçalho descritivo acima dela traz um ano entre
    os dois ("IDEB 2023 (N x P)"). A verificação nota × rendimento continua
    valendo para as linhas.
    """
    completadas, correcoes = list(colunas), []
    for i, nome in enumerate(colunas):
        if not nome.startswith("_coluna_") or i == 0 or i == len(colunas) - 1:
            continue
        antes, depois = _COLUNA_COM_ANO.match(colunas[i - 1]), _COLUNA_COM_ANO.match(colunas[i + 1])
        if not (
            antes
            and depois
            and antes.group(1) == depois.group(1)
            and not antes.group(3)
            and not depois.group(3)
        ):
            continue
        anos = [
            int(m.group(0))
            for valor in cabecalho.iloc[:, i].dropna().astype(str)
            if (m := re.search(r"(?<!\d)(19|20)\d{2}(?!\d)", valor))
        ]
        validos = [a for a in anos if int(antes.group(2)) < a < int(depois.group(2))]
        if len(validos) == 1:
            novo = f"{antes.group(1)}_{validos[0]}"
            if novo not in colunas:
                completadas[i] = novo
                correcoes.append(f"coluna {i}: código vazio -> {novo}")
    return completadas, correcoes


def anos_disponiveis(colunas) -> list[int]:
    return sorted({int(m.group(1)) for c in colunas if (m := re.fullmatch(r"VL_OBSERVADO_(\d{4})", c))})


def para_formato_longo(df: pd.DataFrame, colunas_id: list[str]) -> pd.DataFrame:
    """
    Formato largo (um ano por coluna) -> longo (uma linha por ano).

    Para cada ano, interpreta os valores de cada indicador e define o motivo da
    ausência e a marcação de nota calculada por avaliação estadual. Linhas em
    que a fonte não publica nada para aquele ano ("-" em tudo) não são criadas.
    """
    partes = []
    for ano in anos_disponiveis(df.columns):
        parte = df[colunas_id].copy()
        parte["ano"] = ano
        motivos, asteriscos = {}, {}
        for campo, modelo in INDICADORES.items():
            coluna = modelo.format(ano=ano)
            texto = df[coluna] if coluna in df.columns else pd.Series(pd.NA, index=df.index)
            parte[campo], motivos[campo], asteriscos[campo] = interpretar_valores(texto)

        parte["motivo_ausencia"] = primeiro_motivo(pd.DataFrame({c: motivos[c] for c in COLUNAS_DO_SAEB}))
        parte["nota_de_avaliacao_estadual"] = pd.DataFrame({c: asteriscos[c] for c in COLUNAS_DO_SAEB}).any(
            axis=1
        )
        tem_conteudo = parte[list(INDICADORES)].notna().any(axis=1) | parte["motivo_ausencia"].ne("")
        partes.append(parte[tem_conteudo])
    return pd.concat(partes, ignore_index=True)


def rede_padronizada(rotulo) -> str | None:
    """'Pública' -> 'PUBLICA'; 'Total (3)(4)' -> 'TOTAL'; desconhecida -> None."""
    if rotulo is None or pd.isna(rotulo):
        return None
    return REDES.get(normalizar_texto(remover_chamadas_de_rodape(rotulo)))


def municipais(df: pd.DataFrame, etapa: str) -> pd.DataFrame:
    """Planilha por município (já lida) -> formato longo, com etapa e rede padronizadas."""
    dados = df[df["CO_MUNICIPIO"].astype(str).str.strip().str.fullmatch(r"\d{7}")].copy()
    dados["municipio_id"] = dados["CO_MUNICIPIO"].astype(int)
    dados["rede"] = dados["REDE"].map(rede_padronizada)
    longo = para_formato_longo(dados, ["municipio_id", "rede", "REDE"])
    longo["etapa"] = etapa
    return longo


def oficiais(df: pd.DataFrame, etapa: str, regioes: dict[str, int], ufs: dict[str, int]) -> pd.DataFrame:
    """
    Planilha oficial (Brasil ou regiões/UFs, já lida) -> formato longo.

    `regioes` e `ufs`: nome normalizado -> código IBGE (montados a partir do
    banco). A localidade é identificada pelo nome, porque a planilha não traz
    códigos.
    """
    dados = df.rename(columns={df.columns[0]: "LOCAL", df.columns[1]: "REDE"})
    dados = dados[dados["REDE"].notna() & dados["LOCAL"].notna()].copy()
    nomes = dados["LOCAL"].map(
        lambda nome: ABREVIACOES_DE_UF.get(normalizar_texto(nome), normalizar_texto(nome))
    )

    dados["abrangencia"] = None
    dados.loc[nomes.eq("brasil"), "abrangencia"] = "BRASIL"
    dados.loc[nomes.isin(regioes.keys()), "abrangencia"] = "REGIAO"
    dados.loc[nomes.isin(ufs.keys()), "abrangencia"] = "UF"
    dados["regiao_id"] = nomes.map(regioes).astype("Int64")
    dados["uf_id"] = nomes.map(ufs).astype("Int64")
    dados["rede"] = dados["REDE"].map(rede_padronizada)

    longo = para_formato_longo(dados, ["abrangencia", "regiao_id", "uf_id", "rede", "LOCAL", "REDE"])
    longo["etapa"] = etapa
    return longo


TOLERANCIA_DA_FORMULA = 0.1


def linhas_inconsistentes(df: pd.DataFrame) -> pd.Series:
    """
    Regra de negócio do IDEB: IDEB = nota média padronizada × indicador de rendimento.

    True onde os três valores existem e o IDEB difere do calculado em mais de
    0,1 (o INEP calcula com valores sem arredondamento; na base municipal de
    2025, 320.415 de 320.422 linhas batem exatamente e as demais diferem em
    0,1). Detecta, por exemplo, colunas trocadas na leitura.
    """
    calculado = (df["nota_media_padronizada"] * df["indicador_rendimento"]).round(1)
    tem_os_tres = df[["ideb", "nota_media_padronizada", "indicador_rendimento"]].notna().all(axis=1)
    return tem_os_tres & (df["ideb"] - calculado).abs().gt(TOLERANCIA_DA_FORMULA + 1e-9)


def linhas_fora_da_faixa(df: pd.DataFrame) -> pd.Series:
    """True nas linhas com algum indicador fora da escala válida."""
    fora = pd.Series(False, index=df.index)
    for campo, (minimo, maximo) in FAIXAS.items():
        fora |= fora_da_faixa(df[campo], minimo, maximo)
    return fora
