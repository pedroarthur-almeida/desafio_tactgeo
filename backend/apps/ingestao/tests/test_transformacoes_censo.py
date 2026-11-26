"""
Testes das transformações do Censo Escolar: os dois layouts de origem
(arquivo único até 2024 e tabelas por tema a partir de 2025) devem produzir
exatamente a mesma saída.
"""

import zipfile

import pandas as pd
import pytest

from apps.educacao.choices import Rede
from apps.ingestao.transformacoes import censo

# Três escolas de Recife: municipal com matrícula, estadual sem matrícula de
# escolarização (só atividade complementar) e privada; mais uma paralisada.
ESCOLAS = pd.DataFrame(
    {
        "CO_ENTIDADE": [1, 2, 3, 4],
        "NO_ENTIDADE": ["Escola Municipal A", "Escola Estadual B", "Colégio C", "Escola D"],
        "CO_MUNICIPIO": [2611606] * 4,
        "TP_DEPENDENCIA": [3, 2, 4, 3],
        "TP_LOCALIZACAO": [1, 1, 1, 2],
        "TP_SITUACAO_FUNCIONAMENTO": [1, 1, 1, 2],
        "COLUNA_QUE_NAO_INTERESSA": ["x"] * 4,
    }
)
INFRA = pd.DataFrame(
    {
        "IN_INTERNET": [1, 1, 1, None],
        "IN_INTERNET_ALUNOS": [1, 0, 1, None],
        "IN_BIBLIOTECA_SALA_LEITURA": [1, 0, 1, None],
        "IN_LABORATORIO_INFORMATICA": [0, 0, 1, None],
        "IN_LABORATORIO_CIENCIAS": [0, 0, 1, None],
        "IN_QUADRA_ESPORTES": [1, 1, 1, None],
        "IN_AGUA_POTAVEL": [1, 1, 1, None],
        "IN_ENERGIA_INEXISTENTE": [0, 0, 0, None],
        "IN_ESGOTO_INEXISTENTE": [1, 0, 0, None],
        "IN_ACESSIBILIDADE_INEXISTENTE": [0, 1, 0, None],
        "IN_ALIMENTACAO": [1, 1, 0, None],
    }
)
QUANTIDADES = pd.DataFrame(
    {
        "QT_MAT_BAS": [300, None, 500, None],
        "QT_MAT_INF": [100, None, 100, None],
        "QT_MAT_FUND": [200, None, 300, None],
        "QT_MAT_MED": [0, None, 100, None],
        "QT_MAT_EJA": [0, None, 0, None],
        "QT_MAT_PROF": [0, None, 50, None],  # aluno no médio e no técnico conta duas vezes
        "QT_DOC_BAS": [20, 3, 40, None],
        "QT_TUR_BAS": [12, None, 20, None],
    }
)


def _csv(df: pd.DataFrame) -> bytes:
    return df.to_csv(sep=";", index=False).encode("latin-1")


@pytest.fixture
def zip_layout_unico(tmp_path):
    caminho = tmp_path / "censo_2024.zip"
    with zipfile.ZipFile(caminho, "w") as z:
        z.writestr(
            "dados/microdados_ed_basica_2024.csv", _csv(pd.concat([ESCOLAS, INFRA, QUANTIDADES], axis=1))
        )
    return caminho


@pytest.fixture
def zip_layout_por_tabelas(tmp_path):
    codigos = ESCOLAS[["CO_ENTIDADE"]]
    mat = QUANTIDADES.filter(like="QT_MAT")
    caminho = tmp_path / "censo_2025.zip"
    with zipfile.ZipFile(caminho, "w") as z:
        z.writestr("dados/Tabela_Escola_2025.csv", _csv(pd.concat([ESCOLAS, INFRA], axis=1)))
        # A tabela de matrículas só tem escolas com matrícula (como na fonte real).
        z.writestr("dados/Tabela_Matricula_2025.csv", _csv(pd.concat([codigos, mat], axis=1).iloc[[0, 2]]))
        z.writestr(
            "dados/Tabela_Docente_2025.csv", _csv(pd.concat([codigos, QUANTIDADES[["QT_DOC_BAS"]]], axis=1))
        )
        z.writestr(
            "dados/Tabela_Turma_2025.csv", _csv(pd.concat([codigos, QUANTIDADES[["QT_TUR_BAS"]]], axis=1))
        )
    return caminho


def test_os_dois_layouts_produzem_a_mesma_saida(zip_layout_unico, zip_layout_por_tabelas):
    unico = censo.escolas_em_atividade(censo.ler_microdados(zip_layout_unico), ano=2025)
    por_tabelas = censo.escolas_em_atividade(censo.ler_microdados(zip_layout_por_tabelas), ano=2025)

    colunas = sorted(unico.columns)
    pd.testing.assert_frame_equal(
        unico[colunas].sort_values("escola_id").reset_index(drop=True),
        por_tabelas[colunas].sort_values("escola_id").reset_index(drop=True),
        check_dtype=False,
    )


def test_escolas_em_atividade(zip_layout_unico):
    escolas = censo.escolas_em_atividade(censo.ler_microdados(zip_layout_unico), ano=2024).set_index(
        "escola_id"
    )

    assert list(escolas.index) == [1, 2, 3]  # a paralisada (4) fica de fora
    assert "COLUNA_QUE_NAO_INTERESSA" not in escolas.columns  # só as colunas necessárias
    assert pd.isna(escolas.loc[2, "matriculas"])  # nulo continua nulo, não vira zero
    # Indicadores "inexistente" invertidos para o positivo.
    assert escolas.loc[1, "tem_esgoto"] == 0
    assert escolas.loc[2, "tem_acessibilidade"] == 0
    assert escolas.loc[3, "tem_energia"] == 1


def test_resumo_por_municipio_segue_o_criterio_oficial(zip_layout_unico):
    escolas = censo.escolas_em_atividade(censo.ler_microdados(zip_layout_unico), ano=2024)
    escolas[censo.COLUNAS_INFRAESTRUTURA] = escolas[censo.COLUNAS_INFRAESTRUTURA].astype(bool)

    resumo = censo.resumo_por_municipio(escolas).set_index("rede")

    # A estadual não tem matrícula de escolarização: não conta como escola.
    assert set(resumo.index) == {Rede.MUNICIPAL, Rede.PRIVADA, Rede.PUBLICA, Rede.TOTAL}
    assert resumo.loc[Rede.TOTAL, "escolas"] == 2
    assert resumo.loc[Rede.PUBLICA, "escolas"] == 1
    # Matrícula total é a oficial (300 + 500), não a soma das etapas (que daria 850).
    assert resumo.loc[Rede.TOTAL, "matriculas"] == 800
    assert resumo.loc[Rede.TOTAL, "escolas_com_internet_alunos"] == 2
    assert resumo.loc[Rede.PUBLICA, "escolas_com_laboratorio_ciencias"] == 0
    assert resumo.loc[Rede.TOTAL, "ano"] == 2024
