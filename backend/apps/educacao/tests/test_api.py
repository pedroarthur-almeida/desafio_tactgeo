import pytest

pytestmark = pytest.mark.django_db


def test_ideb_municipal_com_filtros(cliente, base_da_api):
    dados = cliente.get(
        "/api/v1/ideb/municipios/", {"municipio": 2611606, "etapa": "AI", "ano_min": 2023}
    ).json()

    assert [(r["ano"], r["ideb"]) for r in dados["resultados"]] == [(2023, 5.5), (2025, 5.8)]
    assert dados["resultados"][0]["municipio_nome"] == "Recife"
    assert dados["resultados"][0]["uf"] == "PE"


def test_ideb_ausente_traz_o_motivo(cliente, base_da_api):
    dados = cliente.get("/api/v1/ideb/municipios/", {"municipio": 2609600, "etapa": "AF"}).json()

    resultado = dados["resultados"][0]
    assert resultado["ideb"] is None
    assert resultado["motivo_ausencia"] == "PARTICIPACAO_INSUFICIENTE"
    assert resultado["motivo_ausencia_descricao"] == "Participação insuficiente no SAEB (ND)"


def test_ideb_filtra_so_com_resultado(cliente, base_da_api):
    dados = cliente.get("/api/v1/ideb/municipios/", {"etapa": "AF", "com_resultado": "true"}).json()

    assert [r["municipio_nome"] for r in dados["resultados"]] == ["Recife"]


@pytest.mark.parametrize("parametros", [{"etapa": "XX"}, {"rede": "PARTICULAR"}, {"ano": "2025a"}])
def test_ideb_rejeita_filtros_invalidos(cliente, base_da_api, parametros):
    assert cliente.get("/api/v1/ideb/municipios/", parametros).status_code == 400


def test_ideb_oficial_por_uf(cliente, base_da_api):
    dados = cliente.get("/api/v1/ideb/oficial/", {"uf": "PE", "etapa": "EM", "ano": 2025}).json()

    assert {(r["rede"], r["ideb"]) for r in dados["resultados"]} == {("ESTADUAL", 4.7), ("PRIVADA", 5.7)}
    assert dados["resultados"][0]["abrangencia"] == "UF"


def test_ranking_ordena_e_calcula_a_variacao(cliente, base_da_api):
    dados = cliente.get("/api/v1/ideb/ranking/", {"ano": 2025}).json()

    assert dados["total_municipios"] == 3
    assert [r["municipio_nome"] for r in dados["resultados"]] == ["Olinda", "Recife", "João Pessoa"]
    olinda = dados["resultados"][0]
    assert (olinda["posicao"], olinda["ideb"], olinda["ideb_anterior"], olinda["variacao"]) == (
        1,
        7.4,
        5.1,
        2.3,
    )


def test_ranking_dos_piores_de_uma_uf_usando_a_edicao_mais_recente(cliente, base_da_api):
    dados = cliente.get("/api/v1/ideb/ranking/", {"uf": "PE", "ordem": "piores", "limite": 1}).json()

    assert [r["municipio_nome"] for r in dados["resultados"]] == ["Recife"]


def test_ranking_valida_os_parametros(cliente, base_da_api):
    erro = cliente.get("/api/v1/ideb/ranking/", {"limite": 500, "ordem": "aleatoria"}).json()["erro"]

    assert set(erro["detalhes"]) == {"limite", "ordem"}


def test_totais_do_censo_com_percentuais(cliente, base_da_api):
    dados = cliente.get("/api/v1/censo/totais/", {"uf": "PE", "rede": "PUBLICA"}).json()

    assert [linha["ano"] for linha in dados] == [2024, 2025]
    ano_2025 = dados[1]
    assert ano_2025["escolas"] == 15  # Recife (10) + Olinda (5)
    assert ano_2025["matriculas"] == 1300
    assert ano_2025["percentual_escolas_com"]["internet_alunos"] == pytest.approx(46.7)  # 7 de 15


def test_censo_por_municipio(cliente, base_da_api):
    dados = cliente.get("/api/v1/censo/municipios/", {"municipio": 2611606, "rede": "TOTAL"}).json()

    assert [r["ano"] for r in dados["resultados"]] == [2024, 2025]


def test_detalhe_da_escola_traz_os_dados_de_cada_ano(cliente, base_da_api):
    dados = cliente.get("/api/v1/escolas/26000001/").json()

    assert dados["municipio_nome"] == "Recife"
    assert [c["ano"] for c in dados["censos"]] == [2024, 2025]
    assert dados["censos"][0]["dependencia_descricao"] == "Municipal"
    assert dados["censos"][1]["tem_internet_alunos"] is True
