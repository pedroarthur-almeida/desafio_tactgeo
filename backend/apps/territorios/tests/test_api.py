import pytest

pytestmark = pytest.mark.django_db


def test_lista_ufs_filtrando_pela_regiao(cliente, base_da_api):
    dados = cliente.get("/api/v1/ufs/", {"regiao": "ne"}).json()

    assert [uf["sigla"] for uf in dados] == ["PB", "PE"]
    assert dados[0]["regiao"] == {"codigo": 2, "sigla": "NE", "nome": "Nordeste"}


def test_detalhe_da_uf_aceita_sigla_minuscula(cliente, base_da_api):
    assert cliente.get("/api/v1/ufs/pe/").json()["nome"] == "Pernambuco"


def test_busca_municipios_por_uf_e_nome(cliente, base_da_api):
    dados = cliente.get("/api/v1/municipios/", {"uf": "pe", "busca": "rec"}).json()

    assert dados["total"] == 1
    assert dados["resultados"][0] == {"codigo": 2611606, "nome": "Recife", "uf": "PE", "regiao": "NE"}


def test_contornos_em_geojson(cliente, base_da_api):
    dados = cliente.get("/api/v1/municipios/contornos/", {"uf": "PE"}).json()

    assert dados["type"] == "FeatureCollection"
    assert {f["properties"]["nome"] for f in dados["features"]} == {"Recife", "Olinda"}
    assert dados["features"][0]["geometry"]["type"] == "Polygon"


def test_contornos_validam_a_uf(cliente, base_da_api):
    assert cliente.get("/api/v1/municipios/contornos/", {"uf": "Pernambuco"}).status_code == 400


def test_listagem_de_municipios_nao_faz_uma_consulta_por_linha(
    cliente, base_da_api, django_assert_max_num_queries
):
    """select_related evita o problema N+1 (UF e região de cada município)."""
    with django_assert_max_num_queries(3):
        cliente.get("/api/v1/municipios/")
