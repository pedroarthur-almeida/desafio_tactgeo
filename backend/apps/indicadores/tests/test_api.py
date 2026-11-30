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


def test_tabela_sem_detalhes_e_de_um_municipio(cliente, base_da_api):
    url = "/api/v1/indicadores/municipios/"
    enxuta = cliente.get(url, {"ano": 2025, "detalhes": "false"}).json()["municipios"]
    so_recife = cliente.get(url, {"ano": 2025, "municipio": 2611606}).json()["municipios"]

    assert len(enxuta) == 3
    assert all("pares" not in linha and "percentual_escolas_com" not in linha for linha in enxuta)
    assert [linha["municipio_nome"] for linha in so_recife] == ["Recife"]
    assert "pares" in so_recife[0]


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
    referencia = dados["series"]["ideb_referencia"]
    assert {linha["abrangencia"] for linha in referencia} == {"BRASIL", "UF"}
    uf_2025 = [
        r for r in referencia if r["abrangencia"] == "UF" and r["etapa"] == "AI" and r["rede"] == "PUBLICA"
    ]
    assert uf_2025[-1]["ideb"] == dados["comparacao"]["uf"][0]["ideb"]


def test_ficha_de_municipio_inexistente(cliente, base_da_api):
    assert cliente.get("/api/v1/indicadores/municipios/9999999/").status_code == 404


# ---------------------------------------------------------------------------
# Tabela por município: alunos sem internet, esperado na UF, pares e desigualdade
# ---------------------------------------------------------------------------


@pytest.fixture
def escola_sem_internet(base_da_api):
    """Segunda escola de Recife em 2025, estadual e sem internet para os alunos."""
    from apps.educacao.models import CensoEscola, Escola

    escola = Escola.objects.create(
        codigo=26000002, nome="Escola Estadual Teste", municipio=base_da_api["recife"]
    )
    recursos = dict.fromkeys(
        [
            "tem_internet",
            "tem_biblioteca",
            "tem_laboratorio_informatica",
            "tem_laboratorio_ciencias",
            "tem_quadra",
            "tem_agua_potavel",
            "tem_energia",
            "tem_esgoto",
            "tem_acessibilidade",
            "tem_alimentacao",
        ],
        False,
    )
    CensoEscola.objects.create(
        escola=escola,
        ano=2025,
        dependencia=2,
        localizacao=1,
        matriculas=100,
        tem_internet_alunos=False,
        **recursos,
    )


@pytest.fixture
def paulista(base_da_api, uf_pe):
    """Município de PE parecido com Olinda (porte e renda) e com IDEB maior."""
    from decimal import Decimal

    from apps.educacao.models import IdebMunicipal
    from apps.socioeconomico.models import PibMunicipio, PopulacaoMunicipio
    from apps.territorios.models import Municipio

    municipio = Municipio.objects.create(codigo=2610707, nome="Paulista", uf=uf_pe)
    IdebMunicipal.objects.create(
        municipio=municipio, etapa="AI", rede="PUBLICA", ano=2025, ideb=Decimal("7.9")
    )
    PopulacaoMunicipio.objects.create(municipio=municipio, ano=2022, populacao=342_000, fonte="CENSO")
    PopulacaoMunicipio.objects.create(municipio=municipio, ano=2025, populacao=345_000, fonte="ESTIMATIVA")
    PibMunicipio.objects.create(municipio=municipio, ano=2022, pib=6_500_000_000)
    return municipio


def test_resumo_conta_alunos_em_escolas_sem_internet(cliente, base_da_api, escola_sem_internet):
    internet = cliente.get("/api/v1/indicadores/resumo/", {"uf": "PE"}).json()["censo"][
        "alunos_publica_sem_internet"
    ]

    # 300 alunos na escola municipal com internet + 100 na estadual sem internet nenhuma
    # (sem internet para os alunos e sem conexão, as duas medidas).
    assert internet == {
        "alunos": 400,
        "sem_internet": 100,
        "percentual": 25.0,
        "percentual_sem_conexao": 25.0,
    }


def test_tabela_traz_alunos_sem_internet_por_municipio(cliente, base_da_api, escola_sem_internet):
    linhas = {
        m["municipio_nome"]: m
        for m in cliente.get("/api/v1/indicadores/municipios/", {"ano": 2025}).json()["municipios"]
    }

    assert (linhas["Recife"]["alunos"], linhas["Recife"]["alunos_sem_internet"]) == (400, 100)
    assert linhas["Olinda"]["alunos"] is None  # nenhuma escola de Olinda no Censo por escola


def test_esperado_na_uf_compara_com_municipios_da_mesma_uf(cliente, base_da_api, paulista, monkeypatch):
    from apps.indicadores import selectors

    monkeypatch.setattr(selectors, "MINIMO_MUNICIPIOS_ESPERADO", 3)
    dados = cliente.get("/api/v1/indicadores/municipios/", {"ano": 2025}).json()

    assert dados["modelo_na_uf"]["n"] == 3
    por_uf = {}
    for linha in dados["municipios"]:
        por_uf.setdefault(linha["uf"], []).append(linha["diferenca_do_esperado_na_uf"])
    # Cada UF tem o próprio intercepto: as diferenças se anulam dentro da UF.
    assert sum(por_uf["PE"]) == pytest.approx(0, abs=0.02)
    # A PB tem um município só: não há com quem comparar.
    assert por_uf["PB"] == [None]


def test_esperado_na_uf_exige_municipios_suficientes(cliente, base_da_api, paulista):
    dados = cliente.get("/api/v1/indicadores/municipios/", {"ano": 2025}).json()

    assert dados["modelo_na_uf"] is None
    assert {linha["diferenca_do_esperado_na_uf"] for linha in dados["municipios"]} == {None}


def test_pares_sao_da_mesma_uf_parecidos_e_com_ideb_maior(cliente, base_da_api, paulista):
    linhas = {
        m["municipio_nome"]: m
        for m in cliente.get("/api/v1/indicadores/municipios/", {"ano": 2025}).json()["municipios"]
    }

    assert linhas["Olinda"]["pares"] == [{"municipio": 2610707, "municipio_nome": "Paulista", "ideb": 7.9}]
    assert linhas["Paulista"]["pares"] == []  # nenhum parecido com IDEB pelo menos 0,5 maior
    assert linhas["Recife"]["pares"] == []  # porte muito diferente dos demais


def test_desigualdade_por_edicao(cliente, base_da_api):
    dados = cliente.get("/api/v1/indicadores/desigualdade/", {"uf": "pe"}).json()

    pe_2025 = dados["recorte"][-1]
    assert (pe_2025["ano"], pe_2025["p10"], pe_2025["p90"], pe_2025["amplitude"]) == (2025, 5.96, 7.24, 1.28)
    brasil_2025 = dados["brasil"][-1]
    assert (brasil_2025["p10"], brasil_2025["mediana"], brasil_2025["p90"]) == (5.32, 5.8, 7.08)
    assert [m["municipio_nome"] for m in dados["municipios"]] == ["Olinda", "Recife"]
    assert dados["municipios"][1]["serie"] == {"2021": 5.3, "2023": 5.5, "2025": 5.8}


def test_desigualdade_sem_uf_nao_traz_series_e_valida_uf(cliente, base_da_api):
    assert cliente.get("/api/v1/indicadores/desigualdade/").json()["municipios"] == []
    assert cliente.get("/api/v1/indicadores/desigualdade/", {"uf": "XX"}).status_code == 404
    assert cliente.get("/api/v1/indicadores/desigualdade/", {"etapa": "XX"}).status_code == 400


def test_trajetoria_entre_etapas(cliente, base_da_api):
    dados = cliente.get("/api/v1/indicadores/trajetoria/", {"uf": "PE"}).json()

    recife = next(m for m in dados["municipios"] if m["municipio_nome"] == "Recife")
    # Só Recife tem anos iniciais e finais em 2025: fica no meio das duas listas.
    assert recife["diferencas"] == {"2025": 0.0}
    assert (recife["recorrente"], recife["perdas_recentes"]) == (False, 0)
    assert dados["parametros"]["minimo_de_perdas"] == 3
    assert cliente.get("/api/v1/indicadores/trajetoria/", {"uf": "XX"}).status_code == 404


def test_evolucao_das_matriculas(cliente, base_da_api):
    from apps.educacao.models import ResumoCensoMunicipio

    censo = ResumoCensoMunicipio.objects.filter(municipio__nome="Recife")
    censo.filter(ano=2024, rede="PUBLICA").update(matriculas_fundamental=1000)
    censo.filter(ano=2025, rede="PUBLICA").update(matriculas_fundamental=900)
    censo.filter(ano=2024, rede="TOTAL").update(
        matriculas_infantil=100, matriculas_fundamental=1000, matriculas_eja=50
    )
    censo.filter(ano=2025, rede="TOTAL").update(
        matriculas_infantil=150, matriculas_fundamental=900, matriculas_eja=20
    )
    base = censo.get(ano=2025, rede="TOTAL")
    for ano, infantil in ((2024, 100), (2025, 150)):
        base.pk = None
        base.ano, base.rede, base.matriculas_infantil, base.matriculas_fundamental = (
            ano,
            "PRIVADA",
            infantil,
            0,
        )
        base.save()

    dados = cliente.get("/api/v1/indicadores/matriculas/", {"uf": "pe"}).json()
    assert dados["parametros"]["ano_inicial"] == 2024
    assert dados["parametros"]["ano_final"] == 2025
    inicio, fim = dados["serie"]
    assert (inicio["infantil"], inicio["fundamental"], inicio["eja"]) == (100, 1000, 50)
    assert (fim["infantil"], fim["fundamental"], fim["eja"]) == (150, 900, 20)
    assert (fim["regular_publica"], fim["regular_privada"]) == (900, 150)
    assert fim["escolas"] == 28  # Recife (20) e Olinda (8)

    grande = next(p for p in dados["portes"] if p["porte"] == "500_mil_ou_mais")
    assert (grande["variacao_publica"], grande["variacao_privada"]) == (-10.0, 50.0)
    assert grande["participacao_privada"] == 14.3
    recife_linha = next(m for m in dados["municipios"] if m["municipio_nome"] == "Recife")
    assert recife_linha["variacao_publica"] == -10.0

    # Sem UF, a lista por município fica vazia; o ano corta a série.
    brasil = cliente.get("/api/v1/indicadores/matriculas/", {"ano": 2024}).json()
    assert [p["ano"] for p in brasil["serie"]] == [2024]
    assert brasil["municipios"] == []

    assert cliente.get("/api/v1/indicadores/matriculas/", {"uf": "XX"}).status_code == 404
    assert cliente.get("/api/v1/indicadores/matriculas/", {"ano": 2010}).status_code == 404


def test_cobertura_conta_municipios_com_ideb_por_etapa_e_rede(cliente, base_da_api):
    dados = cliente.get("/api/v1/indicadores/cobertura/", {"uf": "pe", "ano": 2025}).json()

    assert dados["total_municipios"] == 2  # Recife e Olinda
    combinacoes = {(c["etapa"], c["rede"]): c["municipios"] for c in dados["combinacoes"]}
    assert combinacoes[("AI", "PUBLICA")] == 2
    assert combinacoes[("AF", "PUBLICA")] == 1  # só Recife tem anos finais
    assert combinacoes[("EM", "MUNICIPAL")] == 0
    assert len(combinacoes) == 9

    assert cliente.get("/api/v1/indicadores/cobertura/").status_code == 200
    assert cliente.get("/api/v1/indicadores/cobertura/", {"uf": "XX"}).status_code == 404


def test_resumo_usa_os_dados_do_ano_da_edicao(cliente, base_da_api):
    # A fixture tem Censo de 2024 e 2025: na edição de 2023 ainda não há Censo.
    em_2023 = cliente.get("/api/v1/indicadores/resumo/", {"uf": "PE", "ano": 2023}).json()
    assert em_2023["censo"]["ano"] is None
    assert em_2023["censo"]["alunos_publica_sem_internet"]["percentual"] is None
    assert em_2023["populacao"]["ano"] == 2022

    em_2025 = cliente.get("/api/v1/indicadores/resumo/", {"uf": "PE", "ano": 2025}).json()
    assert em_2025["censo"]["ano"] == 2025
    assert em_2025["populacao"]["ano"] == 2025
    sem_ano = cliente.get("/api/v1/indicadores/resumo/", {"uf": "PE"}).json()
    assert sem_ano["censo"] == em_2025["censo"]
