from decimal import Decimal

import numpy as np
import pandas as pd
import pytest

from apps.educacao.choices import MotivoAusencia
from apps.ingestao.transformacoes.comum import (
    fora_da_faixa,
    interpretar_valores,
    normalizar_texto,
    para_decimal,
    para_registros,
    primeiro_motivo,
    remover_chamadas_de_rodape,
)


@pytest.mark.parametrize(
    ("texto", "numero", "motivo", "asterisco"),
    [
        ("5.8", 5.8, "", False),
        ("200,40", 200.40, "", False),  # vírgula decimal escrita como texto
        ("195,00*", 195.0, "", True),  # asterisco de nota de rodapé
        ("1", 1.0, "", False),
        ("-", None, "", False),  # sem dado
        ("ND", None, MotivoAusencia.PARTICIPACAO_INSUFICIENTE, False),
        ("ND*", None, MotivoAusencia.NAO_DIVULGACAO_SOLICITADA, False),
        ("ND***", None, MotivoAusencia.EXTRAVIO_DE_PROVAS, False),
        (None, None, "", False),
    ],
)
def test_interpretar_valores_do_inep(texto, numero, motivo, asterisco):
    numeros, motivos, asteriscos = interpretar_valores(pd.Series([texto], dtype=object))

    if numero is None:
        assert np.isnan(numeros.iloc[0])
    else:
        assert numeros.iloc[0] == pytest.approx(numero)
    assert motivos.iloc[0] == motivo
    assert bool(asteriscos.iloc[0]) == asterisco


def test_primeiro_motivo_escolhe_o_mais_grave():
    motivos = pd.DataFrame(
        {
            "a": [MotivoAusencia.PARTICIPACAO_INSUFICIENTE, "", ""],
            "b": [MotivoAusencia.EXTRAVIO_DE_PROVAS, MotivoAusencia.NAO_DIVULGACAO_SOLICITADA, ""],
        }
    )
    assert primeiro_motivo(motivos).tolist() == [
        MotivoAusencia.EXTRAVIO_DE_PROVAS,
        MotivoAusencia.NAO_DIVULGACAO_SOLICITADA,
        "",
    ]


@pytest.mark.parametrize(
    ("entrada", "esperado"),
    [("  São   Paulo ", "sao paulo"), ("R. G. do Norte", "r. g. do norte"), ("PÚBLICA", "publica")],
)
def test_normalizar_texto(entrada, esperado):
    assert normalizar_texto(entrada) == esperado


@pytest.mark.parametrize(
    ("entrada", "esperado"), [("Total (3)(4)", "Total"), ("Privada (1)", "Privada"), ("Pública", "Pública")]
)
def test_remover_chamadas_de_rodape(entrada, esperado):
    assert remover_chamadas_de_rodape(entrada) == esperado


def test_para_decimal_arredonda_para_as_casas_da_coluna():
    assert para_decimal(5.85, 1) == Decimal("5.9")
    assert para_decimal(0.8852534, 6) == Decimal("0.885253")
    assert para_decimal(float("nan"), 1) is None


def test_para_registros_troca_nan_por_none_e_converte_decimais():
    df = pd.DataFrame({"municipio_id": [2611606, 2611606], "ideb": [5.8, np.nan], "texto": ["a", None]})

    registros = para_registros(df, {"ideb": 1})

    assert registros == [
        {"municipio_id": 2611606, "ideb": Decimal("5.8"), "texto": "a"},
        {"municipio_id": 2611606, "ideb": None, "texto": None},
    ]
    assert type(registros[0]["municipio_id"]) is int  # o driver do banco não aceita tipos do numpy


def test_fora_da_faixa_ignora_nulos():
    serie = pd.Series([-1, 0, 5, 10, 11, np.nan])
    assert fora_da_faixa(serie, 0, 10).tolist() == [True, False, False, False, True, False]
