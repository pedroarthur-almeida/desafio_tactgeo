"""Transformações das fontes do IBGE (Localidades, SIDRA e Malhas)."""

import pandas as pd


def localidades(municipios_json: list[dict]) -> dict[str, pd.DataFrame]:
    """
    Resposta da API de Localidades -> tabelas de regiões, UFs e municípios.

    A UF e a região são lidas pelo caminho
    `regiao-imediata -> regiao-intermediaria -> UF`, que é sempre preenchido.
    O caminho `microrregiao -> mesorregiao -> UF` não serve: municípios novos
    (ex.: Boa Esperança do Norte/MT, 2025) ainda não têm microrregião.
    """
    regioes, ufs, municipios = {}, {}, []
    for municipio in municipios_json:
        uf = municipio["regiao-imediata"]["regiao-intermediaria"]["UF"]
        regiao = uf["regiao"]
        regioes[regiao["id"]] = {"codigo": regiao["id"], "sigla": regiao["sigla"], "nome": regiao["nome"]}
        ufs[uf["id"]] = {
            "codigo": uf["id"],
            "sigla": uf["sigla"],
            "nome": uf["nome"],
            "regiao_id": regiao["id"],
        }
        municipios.append({"codigo": municipio["id"], "nome": municipio["nome"].strip(), "uf_id": uf["id"]})

    return {
        "regioes": pd.DataFrame(regioes.values()),
        "ufs": pd.DataFrame(ufs.values()),
        "municipios": pd.DataFrame(municipios),
    }


def sidra(respostas: list[list[dict]]) -> pd.DataFrame:
    """
    Respostas da API SIDRA (uma por período) -> tabela (codigo, ano, valor, texto_original).

    A primeira linha de cada resposta é um cabeçalho descritivo, não um dado.
    Valores indisponíveis vêm como "..." (ou "-", "X") e viram NaN.
    """
    linhas = []
    for resposta in respostas:
        for item in resposta[1:]:
            linhas.append({"codigo": int(item["D1C"]), "ano": int(item["D3C"]), "texto_original": item["V"]})
    df = pd.DataFrame(linhas, columns=["codigo", "ano", "texto_original"])
    df["valor"] = pd.to_numeric(df["texto_original"], errors="coerce")
    return df


def malha(geojson: dict) -> pd.DataFrame:
    """GeoJSON da API de Malhas -> tabela (codigo, geometria)."""
    return pd.DataFrame(
        [
            {"codigo": int(feature["properties"]["codarea"]), "geometria": feature["geometry"]}
            for feature in geojson["features"]
        ],
        columns=["codigo", "geometria"],
    )
