import math

import pytest

pytestmark = pytest.mark.django_db


def test_resumo_do_brasil_usa_o_ideb_oficial(cliente, base_da_api):
    dados = cliente.get("/api/v1/indicadores/resumo/").json()

    assert dados["recorte"]["abrangencia"] == "BRASIL"
    anos_iniciais = dados["ideb"][0]
    assert (anos_iniciais["ideb"], anos_iniciais["ideb_anterior"], anos_iniciais["variacao"]) == (
        6.0,
        5.7,
        0.3,
    )
    assert dados["censo"]["matriculas"] == 2700 + 700 + 1500
    assert dados["populacao"] == {"ano": 2025, "valor": 1_590_000 + 350_000 + 870_000}


def test_resumo_da_uf_usa_a_rede_estadual_no_ensino_medio(cliente, base_da_api):
    """O INEP não publica a rede pública do ensino médio por UF."""
    dados = cliente.get("/api/v1/indicadores/resumo/", {"uf": "pe"}).json()

    por_etapa = {linha["etapa"]: linha for linha in dados["ideb"]}
    assert (por_etapa["AI"]["rede"], por_etapa["AI"]["ideb"]) == ("PUBLICA", 5.8)
    assert (por_etapa["EM"]["rede"], por_etapa["EM"]["ideb"]) == ("ESTADUAL", 4.7)


def test_resumo_do_municipio(cliente, base_da_api):
    dados = cliente.get("/api/v1/indicadores/resumo/", {"municipio": 2611606}).json()

    assert dados["recorte"]["nome"] == "Recife"
    assert dados["censo"]["matriculas_variacao_percentual"] == -10.0  # 3000 -> 2700
    assert dados["censo"]["escolas_publicas_com_internet_alunos"] == {"2024": 40.0, "2025": 60.0}
    assert dados["pib_per_capita"]["ano"] == 2022  # último ano com PIB e população
    assert dados["ideb"][0]["meta_2021"] == 5.5


def test_resumo_valida_os_parametros(cliente, base_da_api):
    assert cliente.get("/api/v1/indicadores/resumo/", {"uf": "PE", "municipio": 2611606}).status_code == 400
    assert cliente.get("/api/v1/indicadores/resumo/", {"uf": "XX"}).status_code == 404


def test_tabela_analitica_por_municipio(cliente, base_da_api):
    dados = cliente.get("/api/v1/indicadores/municipios/", {"ano": 2025}).json()

    assert dados["parametros"]["ano_pib_per_capita"] == 2022
    assert dados["modelo"]["n"] == 3
    linhas = {linha["municipio_nome"]: linha for linha in dados["municipios"]}

    recife = linhas["Recife"]
    assert recife["variacao"] == 0.3
    assert recife["atingiu_meta_2021"] is False  # 5.3 < 5.5
    assert recife["ideb_por_etapa"] == {"AI": 5.8, "AF": 4.9, "EM": None}
    assert recife["percentual_escolas_com"]["internet_alunos"] == 60.0

    olinda = linhas["Olinda"]
    assert olinda["variacao_atipica"] is True  # 5.1 -> 7.4
    assert olinda["atingiu_meta_2021"] is True

    # Diferença do esperado = observado − (intercepto + inclinação × ln(PIB per capita)).
    modelo = dados["modelo"]
    esperado = modelo["intercepto"] + modelo["inclinacao"] * math.log(recife["pib_per_capita"])
    assert recife["diferenca_do_esperado"] == pytest.approx(recife["ideb"] - esperado, abs=0.02)


def test_tabela_ajusta_o_modelo_no_pais_mesmo_filtrando_uma_uf(cliente, base_da_api):
    brasil = cliente.get("/api/v1/indicadores/municipios/", {"ano": 2025}).json()
    pernambuco = cliente.get("/api/v1/indicadores/municipios/", {"ano": 2025, "uf": "PE"}).json()

    assert {linha["uf"] for linha in pernambuco["municipios"]} == {"PE"}
    assert pernambuco["modelo"] == brasil["modelo"]


def test_tabela_rejeita_ano_sem_edicao_do_ideb(cliente, base_da_api):
    erro = cliente.get("/api/v1/indicadores/municipios/", {"ano": 2024}).json()["erro"]

    assert "anos ímpares" in erro["detalhes"]["ano"][0]


def test_ficha_do_municipio(cliente, base_da_api):
    dados = cliente.get("/api/v1/indicadores/municipios/2611606/").json()

    assert dados["municipio"]["uf_nome"] == "Pernambuco"
    assert dados["comparacao"]["uf"][0]["ideb"] == 5.8
    assert dados["comparacao"]["brasil"][0]["ideb"] == 6.0
    assert [linha["ano"] for linha in dados["series"]["censo"]] == [2024, 2025]
    assert {linha["ano"] for linha in dados["series"]["populacao"]} == {2022, 2025}


def test_ficha_de_municipio_inexistente(cliente, base_da_api):
    assert cliente.get("/api/v1/indicadores/municipios/9999999/").status_code == 404
