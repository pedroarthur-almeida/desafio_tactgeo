import pandas as pd

from apps.ingestao.transformacoes import ibge


def municipio(
    codigo, nome, uf_codigo, uf_sigla, uf_nome, regiao=(2, "NE", "Nordeste"), com_microrregiao=True
):
    uf = {
        "id": uf_codigo,
        "sigla": uf_sigla,
        "nome": uf_nome,
        "regiao": dict(zip(("id", "sigla", "nome"), regiao, strict=True)),
    }
    return {
        "id": codigo,
        "nome": nome,
        "microrregiao": {"mesorregiao": {"UF": uf}} if com_microrregiao else None,
        "regiao-imediata": {"regiao-intermediaria": {"UF": uf}},
    }


def test_localidades_monta_regioes_ufs_e_municipios():
    resposta = [
        municipio(2611606, "Recife", 26, "PE", "Pernambuco"),
        municipio(2507507, "João Pessoa", 25, "PB", "Paraíba"),
        # Município novo, ainda sem microrregião no IBGE (caso real: Boa Esperança do Norte/MT).
        municipio(
            5101837, "Boa Esperança do Norte", 51, "MT", "Mato Grosso", (5, "CO", "Centro-Oeste"), False
        ),
    ]

    tabelas = ibge.localidades(resposta)

    assert sorted(tabelas["regioes"]["sigla"]) == ["CO", "NE"]
    assert sorted(tabelas["ufs"]["sigla"]) == ["MT", "PB", "PE"]
    novo = tabelas["municipios"].set_index("codigo").loc[5101837]
    assert novo["uf_id"] == 51


def test_sidra_ignora_o_cabecalho_e_marca_valores_indisponiveis():
    resposta = [
        {"V": "Valor", "D1C": "Município (Código)", "D3C": "Ano (Código)"},  # cabeçalho descritivo
        {"V": "1587707", "D1C": "2611606", "D3C": "2024"},
        {"V": "...", "D1C": "5101837", "D3C": "2024"},
    ]

    df = ibge.sidra([resposta])

    assert len(df) == 2
    assert df.loc[0, "valor"] == 1587707
    assert pd.isna(df.loc[1, "valor"])
    assert df.loc[1, "texto_original"] == "..."


def test_malha_extrai_codigo_e_geometria():
    geojson = {
        "type": "FeatureCollection",
        "features": [
            {"properties": {"codarea": "2611606"}, "geometry": {"type": "Polygon", "coordinates": []}}
        ],
    }

    df = ibge.malha(geojson)

    assert df.loc[0, "codigo"] == 2611606
    assert df.loc[0, "geometria"]["type"] == "Polygon"
