"""
Testes das transformações do IDEB com planilhas em miniatura que reproduzem
o formato real do INEP: cabeçalho decorativo, códigos de coluna, formato
largo, marcadores de ausência e notas de rodapé no fim.
"""

import io

import numpy as np
import pandas as pd
import pytest

from apps.educacao.choices import MotivoAusencia, Rede
from apps.ingestao.transformacoes import ideb


def planilha_xlsx(linhas: list[list]) -> bytes:
    arquivo = io.BytesIO()
    pd.DataFrame(linhas).to_excel(arquivo, header=False, index=False)
    return arquivo.getvalue()


CODIGOS_2023_2025 = [
    "VL_APROVACAO_2023_SI_4",
    "VL_INDICADOR_REND_2023",
    "VL_NOTA_MATEMATICA_2023",
    "VL_NOTA_PORTUGUES_2023",
    "VL_NOTA_MEDIA_2023",
    "VL_OBSERVADO_2023",
    "VL_APROVACAO_2025_SI_4",
    "VL_INDICADOR_REND_2025",
    "VL_NOTA_MATEMATICA_2025",
    "VL_NOTA_PORTUGUES_2025",
    "VL_NOTA_MEDIA_2025",
    "VL_OBSERVADO_2025",
]


@pytest.fixture
def planilha_municipal() -> bytes:
    vazio = [None] * (4 + len(CODIGOS_2023_2025))
    return planilha_xlsx(
        [
            [None, "Ministério da Educação", *vazio[2:]],
            vazio,
            ["Ensino Fundamental Regular - Anos Iniciais", *vazio[1:]],
            ["SG_UF", "CO_MUNICIPIO", "NO_MUNICIPIO", "REDE", *CODIGOS_2023_2025],
            # Recife, rede pública: 2023 completo; 2025 com vírgula e asterisco.
            ["PE", "2611606", "Recife", "Pública", "95.1", "0.951", "220", "210", "5.8", "5.5",
             "96", "0.96", "230,10*", "215", "6", "5.8"],
            # Mesmo município, rede federal: sem dados em 2023 ("-"), ND em 2025.
            ["PE", "2611606", "Recife", "Federal", "-", "-", "-", "-", "-", "-",
             "-", "-", "ND", "ND", "ND", "-"],
            vazio,
            ["Notas: ND - Número de participantes no SAEB insuficiente...", *vazio[1:]],
        ]
    )  # fmt: skip


def test_ler_planilha_acha_o_cabecalho_e_ignora_o_decorativo(planilha_municipal):
    df = ideb.ler_planilha(planilha_municipal)

    assert list(df.columns[:4]) == ["SG_UF", "CO_MUNICIPIO", "NO_MUNICIPIO", "REDE"]
    assert ideb.anos_disponiveis(df.columns) == [2023, 2025]


def test_municipais_converte_para_formato_longo_e_trata_os_valores(planilha_municipal):
    longo = ideb.municipais(ideb.ler_planilha(planilha_municipal), etapa="AI")

    # Nota de rodapé descartada; rede federal 2023 sem nenhum dado não vira linha.
    assert len(longo) == 3
    publica_2025 = longo[(longo["rede"] == Rede.PUBLICA) & (longo["ano"] == 2025)].iloc[0]
    assert publica_2025["municipio_id"] == 2611606
    assert publica_2025["etapa"] == "AI"
    assert publica_2025["ideb"] == pytest.approx(5.8)
    assert publica_2025["nota_matematica"] == pytest.approx(230.10)
    assert bool(publica_2025["nota_de_avaliacao_estadual"]) is True
    assert np.isnan(publica_2025["meta"])  # não há meta depois de 2021

    federal_2025 = longo[(longo["rede"] == Rede.FEDERAL) & (longo["ano"] == 2025)].iloc[0]
    assert np.isnan(federal_2025["ideb"])
    assert federal_2025["motivo_ausencia"] == MotivoAusencia.PARTICIPACAO_INSUFICIENTE


def test_corrigir_colunas_repetidas_usa_o_ano_do_bloco():
    """Caso real: rendimento de 2025 publicado como VL_INDICADOR_REND_2023."""
    colunas = [
        "VL_APROVACAO_2023_SI_4",
        "VL_INDICADOR_REND_2023",
        "VL_APROVACAO_2025_4",
        "VL_INDICADOR_REND_2023",
    ]

    corrigidas, correcoes = ideb.corrigir_colunas_repetidas(colunas)

    assert corrigidas[-1] == "VL_INDICADOR_REND_2025"
    assert correcoes == ["coluna 3: VL_INDICADOR_REND_2023 -> VL_INDICADOR_REND_2025"]


def test_coluna_repetida_sem_correcao_possivel_interrompe_a_leitura():
    with pytest.raises(ValueError, match="não pôde ser corrigida"):
        ideb.corrigir_colunas_repetidas(["VL_OBSERVADO_2023", "VL_OBSERVADO_2023"])


def test_linhas_inconsistentes_com_a_formula_do_ideb():
    df = pd.DataFrame(
        {
            "ideb": [5.8, 5.9, 4.0, np.nan],
            "nota_media_padronizada": [6.1, 6.1, 6.1, 6.1],
            "indicador_rendimento": [0.95, 0.95, 0.95, 0.95],
        }
    )
    # 6.1 x 0.95 = 5.795 -> 5.8: diferença 0 e 0.1 são aceitas; 1.8 não; sem IDEB não se avalia.
    assert ideb.linhas_inconsistentes(df).tolist() == [False, False, True, False]


@pytest.mark.parametrize(
    ("rotulo", "rede"),
    [("Pública", Rede.PUBLICA), ("Total (3)(4)", Rede.TOTAL), ("Privada (1)", Rede.PRIVADA), ("Outra", None)],
)
def test_rede_padronizada(rotulo, rede):
    assert ideb.rede_padronizada(rotulo) == rede


def test_oficiais_identifica_brasil_regiao_e_uf_inclusive_abreviada():
    planilha = pd.DataFrame(
        {
            "_coluna_0": ["Brasil", "Nordeste", "R. G. do Norte", "Atlântida"],
            "_coluna_1": ["Total", "Pública", "Privada (1)", "Total"],
            "VL_OBSERVADO_2025": ["6.0", "5.5", "7.1", "5.0"],
        }
    )
    regioes = {"nordeste": 2}
    ufs = {"rio grande do norte": 24}

    longo = ideb.oficiais(planilha, "AI", regioes, ufs).set_index("LOCAL")

    assert longo.loc["Brasil", "abrangencia"] == "BRASIL"
    assert longo.loc["Nordeste", "abrangencia"] == "REGIAO"
    assert longo.loc["Nordeste", "regiao_id"] == 2
    assert longo.loc["R. G. do Norte", "abrangencia"] == "UF"
    assert longo.loc["R. G. do Norte", "uf_id"] == 24
    assert longo.loc["R. G. do Norte", "rede"] == Rede.PRIVADA
    assert longo.loc["Atlântida", "abrangencia"] is None  # descartada depois pelo pipeline


def test_codigo_vazio_e_completado_pelo_ano_do_cabecalho():
    # Planilha do Brasil de 2025, anos finais: o código de 2023 veio em branco.
    colunas = ["BRASIL", "VL_OBSERVADO_2021", "_coluna_2", "VL_OBSERVADO_2025"]
    cabecalho = pd.DataFrame(
        [["Brasil", "IDEB\n20211\n(N x P)", "IDEB\n2023\n(N x P)", "IDEB\n2025\n(N x P)"]]
    )

    completadas, correcoes = ideb.completar_codigos_vazios(colunas, cabecalho)

    assert completadas[2] == "VL_OBSERVADO_2023"
    assert correcoes == ["coluna 2: código vazio -> VL_OBSERVADO_2023"]


def test_codigo_vazio_sem_ano_no_cabecalho_fica_como_esta():
    colunas = ["VL_OBSERVADO_2021", "_coluna_1", "VL_OBSERVADO_2025"]
    completadas, correcoes = ideb.completar_codigos_vazios(colunas, pd.DataFrame([["", "Observação", ""]]))
    assert completadas == colunas and correcoes == []
