import pytest

pytestmark = pytest.mark.django_db


def test_pib_per_capita_e_calculado_com_a_populacao_do_mesmo_ano(cliente, base_da_api):
    dados = cliente.get("/api/v1/pib/", {"municipio": 2611606}).json()["resultados"]

    ano_2022, ano_2023 = dados
    assert ano_2022["populacao"] == 1_488_920
    assert ano_2022["pib_per_capita"] == pytest.approx(60_078_764_000 / 1_488_920, abs=0.01)
    # Sem população publicada em 2023: per capita nulo (sem interpolação).
    assert ano_2023["populacao"] is None
    assert ano_2023["pib_per_capita"] is None


def test_populacao_por_uf_e_ano(cliente, base_da_api):
    dados = cliente.get("/api/v1/populacao/", {"uf": "PE", "ano": 2022}).json()["resultados"]

    assert {(r["municipio_nome"], r["fonte"]) for r in dados} == {("Recife", "CENSO"), ("Olinda", "CENSO")}
