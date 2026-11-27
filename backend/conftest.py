"""Dados de apoio (fixtures) compartilhados pelos testes de todos os apps."""

from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from apps.territorios.models import UF, Municipio, Regiao


@pytest.fixture
def regiao_nordeste(db):
    return Regiao.objects.create(codigo=2, sigla="NE", nome="Nordeste")


@pytest.fixture
def uf_pe(regiao_nordeste):
    return UF.objects.create(codigo=26, sigla="PE", nome="Pernambuco", regiao=regiao_nordeste)


@pytest.fixture
def recife(uf_pe):
    return Municipio.objects.create(codigo=2611606, nome="Recife", uf=uf_pe)


@pytest.fixture
def cliente():
    return APIClient()


@pytest.fixture
def base_da_api(recife, uf_pe, regiao_nordeste):
    """
    Base pequena e completa para os testes da API: três municípios em duas
    UFs, IDEB (2021, 2023 e 2025, municipal e oficial), Censo, população, PIB,
    contornos, uma escola e execuções do ETL.
    """
    from apps.educacao.models import CensoEscola, Escola, IdebMunicipal, IdebOficial, ResumoCensoMunicipio
    from apps.ingestao.models import ExecucaoIngestao
    from apps.socioeconomico.models import PibMunicipio, PopulacaoMunicipio
    from apps.territorios.models import ContornoMunicipio

    olinda = Municipio.objects.create(codigo=2609600, nome="Olinda", uf=uf_pe)
    paraiba = UF.objects.create(codigo=25, sigla="PB", nome="Paraíba", regiao=regiao_nordeste)
    joao_pessoa = Municipio.objects.create(codigo=2507507, nome="João Pessoa", uf=paraiba)
    municipios = {"recife": recife, "olinda": olinda, "joao_pessoa": joao_pessoa}

    # IDEB municipal, anos iniciais, rede pública: (2021, meta 2021, 2023, 2025)
    series = {
        "recife": (5.3, 5.5, 5.5, 5.8),
        "olinda": (5.0, 4.8, 5.1, 7.4),
        "joao_pessoa": (4.9, 5.2, 5.0, 5.2),
    }
    for nome, (i2021, meta, i2023, i2025) in series.items():
        for ano, ideb, meta_ano in ((2021, i2021, meta), (2023, i2023, None), (2025, i2025, None)):
            IdebMunicipal.objects.create(
                municipio=municipios[nome],
                etapa="AI",
                rede="PUBLICA",
                ano=ano,
                ideb=Decimal(str(ideb)),
                meta=Decimal(str(meta_ano)) if meta_ano else None,
            )
    IdebMunicipal.objects.create(municipio=recife, etapa="AF", rede="PUBLICA", ano=2025, ideb=Decimal("4.9"))
    IdebMunicipal.objects.create(
        municipio=olinda,
        etapa="AF",
        rede="PUBLICA",
        ano=2025,
        ideb=None,
        motivo_ausencia="PARTICIPACAO_INSUFICIENTE",
    )

    # IDEB oficial: Brasil e PE. Ensino médio de PE só na rede estadual (como na fonte real).
    for abrangencia, uf, etapa, rede, ano, ideb in (
        ("BRASIL", None, "AI", "PUBLICA", 2023, "5.7"),
        ("BRASIL", None, "AI", "PUBLICA", 2025, "6.0"),
        ("UF", uf_pe, "AI", "PUBLICA", 2023, "5.3"),
        ("UF", uf_pe, "AI", "PUBLICA", 2025, "5.8"),
        ("UF", uf_pe, "EM", "ESTADUAL", 2023, "4.5"),
        ("UF", uf_pe, "EM", "ESTADUAL", 2025, "4.7"),
        ("UF", uf_pe, "EM", "PRIVADA", 2025, "5.7"),
    ):
        IdebOficial.objects.create(
            abrangencia=abrangencia, uf=uf, etapa=etapa, rede=rede, ano=ano, ideb=Decimal(ideb)
        )

    # Censo: resumo por município (redes PUBLICA e TOTAL), 2024 e 2025.
    zeros = dict.fromkeys(
        [
            "matriculas_infantil",
            "matriculas_fundamental",
            "matriculas_medio",
            "matriculas_eja",
            "matriculas_profissional",
            "escolas_com_biblioteca",
            "escolas_com_laboratorio_informatica",
            "escolas_com_laboratorio_ciencias",
            "escolas_com_quadra",
            "escolas_com_agua_potavel",
            "escolas_com_esgoto",
            "escolas_com_acessibilidade",
        ],
        0,
    )
    for municipio, ano, rede, escolas, matriculas, internet in (
        (recife, 2024, "PUBLICA", 10, 1000, 4),
        (recife, 2025, "PUBLICA", 10, 900, 6),
        (recife, 2024, "TOTAL", 20, 3000, 12),
        (recife, 2025, "TOTAL", 20, 2700, 15),
        (olinda, 2025, "PUBLICA", 5, 400, 1),
        (olinda, 2025, "TOTAL", 8, 700, 3),
        (joao_pessoa, 2025, "TOTAL", 10, 1500, 5),
    ):
        ResumoCensoMunicipio.objects.create(
            municipio=municipio,
            ano=ano,
            rede=rede,
            escolas=escolas,
            matriculas=matriculas,
            docentes=escolas * 10,
            turmas=matriculas // 30,
            escolas_com_internet_alunos=internet,
            **zeros,
        )

    # População e PIB: 2022 (Censo) e 2025 (estimativa); PIB só em 2022 e 2023.
    for municipio, pop_2022, pop_2025, pib_2022 in (
        (recife, 1_488_920, 1_590_000, 60_078_764_000),
        (olinda, 349_976, 350_000, 7_000_000_000),
        (joao_pessoa, 833_932, 870_000, 25_000_000_000),
    ):
        PopulacaoMunicipio.objects.create(municipio=municipio, ano=2022, populacao=pop_2022, fonte="CENSO")
        PopulacaoMunicipio.objects.create(
            municipio=municipio, ano=2025, populacao=pop_2025, fonte="ESTIMATIVA"
        )
        PibMunicipio.objects.create(municipio=municipio, ano=2022, pib=pib_2022)
        PibMunicipio.objects.create(municipio=municipio, ano=2023, pib=pib_2022 + 1)

    for municipio in municipios.values():
        ContornoMunicipio.objects.create(
            municipio=municipio,
            geometria={"type": "Polygon", "coordinates": [[[0, 0], [1, 0], [1, 1], [0, 0]]]},
        )

    escola = Escola.objects.create(codigo=26000001, nome="Escola Municipal Teste", municipio=recife)
    for ano in (2024, 2025):
        CensoEscola.objects.create(
            escola=escola,
            ano=ano,
            dependencia=3,
            localizacao=1,
            matriculas=300,
            tem_internet=True,
            tem_internet_alunos=ano == 2025,
            tem_biblioteca=True,
            tem_laboratorio_informatica=False,
            tem_laboratorio_ciencias=False,
            tem_quadra=True,
            tem_agua_potavel=True,
            tem_energia=True,
            tem_esgoto=True,
            tem_acessibilidade=False,
            tem_alimentacao=True,
        )

    falha = ExecucaoIngestao.objects.create(
        fonte="INEP_IDEB_OFICIAL",
        parametros={
            "arquivo_descartes": "C:/caminho/interno.csv",
            "correcoes_na_origem": ["coluna 78: X -> Y"],
        },
    )
    falha.situacao, falha.finalizada_em = "FALHA", falha.iniciada_em
    falha.mensagem_erro = "Traceback (most recent call last): segredo interno"
    falha.save()
    return municipios
