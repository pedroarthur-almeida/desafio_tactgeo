"""
Testes das restrições de integridade do banco.

Cada teste tenta gravar um dado inválido e confirma que o próprio PostgreSQL
o recusa. É isso que garante a integridade mesmo que o ETL tenha um erro.
"""

from decimal import Decimal

import pytest
from django.db import IntegrityError, transaction

from apps.educacao.choices import AbrangenciaIdeb, Etapa, MotivoAusencia, Rede
from apps.educacao.models import CensoEscola, Escola, IdebMunicipal, IdebOficial, ResumoCensoMunicipio


def criar_ideb(municipio, **campos):
    valores = {"etapa": Etapa.ANOS_INICIAIS, "rede": Rede.PUBLICA, "ano": 2025, "ideb": Decimal("5.8")}
    valores.update(campos)
    return IdebMunicipal.objects.create(municipio=municipio, **valores)


# --- IDEB municipal ----------------------------------------------------------


def test_ideb_valido_e_gravado(recife):
    criar_ideb(recife)
    assert IdebMunicipal.objects.count() == 1


def test_ideb_nao_aceita_duplicata_de_municipio_etapa_rede_e_ano(recife):
    criar_ideb(recife)
    with pytest.raises(IntegrityError), transaction.atomic():
        criar_ideb(recife, ideb=Decimal("6.0"))


@pytest.mark.parametrize(
    ("campo", "valor"),
    [
        ("ideb", Decimal("10.1")),
        ("ideb", Decimal("-0.1")),
        ("meta", Decimal("10.5")),
        ("taxa_aprovacao", Decimal("100.1")),
        ("indicador_rendimento", Decimal("1.000001")),
        ("nota_media_padronizada", Decimal("10.000001")),
        ("nota_matematica", Decimal("-1")),
    ],
)
def test_ideb_recusa_valores_fora_da_escala(recife, campo, valor):
    with pytest.raises(IntegrityError), transaction.atomic():
        criar_ideb(recife, **{campo: valor})


@pytest.mark.parametrize("ano", [2003, 2024])
def test_ideb_recusa_ano_que_nao_e_edicao(recife, ano):
    with pytest.raises(IntegrityError), transaction.atomic():
        criar_ideb(recife, ano=ano)


@pytest.mark.parametrize(
    ("campo", "valor"),
    # "XYZ" cabe na coluna: o que o recusa é a restrição de rede válida.
    [("etapa", "XX"), ("rede", "XYZ"), ("rede", Rede.PRIVADA), ("rede", Rede.TOTAL)],
)
def test_ideb_municipal_recusa_categorias_invalidas(recife, campo, valor):
    with pytest.raises(IntegrityError), transaction.atomic():
        criar_ideb(recife, **{campo: valor})


def test_ideb_ausente_pode_registrar_o_motivo(recife):
    resultado = criar_ideb(recife, ideb=None, motivo_ausencia=MotivoAusencia.PARTICIPACAO_INSUFICIENTE)
    assert resultado.ideb is None


# --- IDEB oficial -------------------------------------------------------------


def test_ideb_oficial_nao_aceita_o_brasil_duas_vezes(db):
    """Sem nulls_distinct=False, os NULL de regiao/uf permitiriam a duplicata."""
    campos = {
        "abrangencia": AbrangenciaIdeb.BRASIL,
        "etapa": Etapa.ANOS_INICIAIS,
        "rede": Rede.TOTAL,
        "ano": 2025,
    }
    IdebOficial.objects.create(**campos)
    with pytest.raises(IntegrityError), transaction.atomic():
        IdebOficial.objects.create(**campos)


@pytest.mark.parametrize(
    "localizacao",
    [
        {"abrangencia": AbrangenciaIdeb.UF},  # UF sem informar qual
        {"abrangencia": AbrangenciaIdeb.BRASIL, "uf": "pe"},  # Brasil com UF
        {"abrangencia": AbrangenciaIdeb.REGIAO, "uf": "pe"},  # região com UF e sem região
    ],
)
def test_ideb_oficial_exige_abrangencia_coerente(uf_pe, localizacao):
    if localizacao.get("uf") == "pe":
        localizacao = {**localizacao, "uf": uf_pe}
    with pytest.raises(IntegrityError), transaction.atomic():
        IdebOficial.objects.create(etapa=Etapa.ANOS_INICIAIS, rede=Rede.TOTAL, ano=2025, **localizacao)


def test_ideb_oficial_da_uf_e_gravado(uf_pe):
    IdebOficial.objects.create(
        abrangencia=AbrangenciaIdeb.UF, uf=uf_pe, etapa=Etapa.ANOS_INICIAIS, rede=Rede.PRIVADA, ano=2025
    )
    assert uf_pe.resultados_ideb.count() == 1


# --- Censo Escolar ------------------------------------------------------------


def criar_censo(escola, **campos):
    infraestrutura = {
        nome: True
        for nome in (
            "tem_internet",
            "tem_internet_alunos",
            "tem_biblioteca",
            "tem_laboratorio_informatica",
            "tem_laboratorio_ciencias",
            "tem_quadra",
            "tem_agua_potavel",
            "tem_energia",
            "tem_esgoto",
            "tem_acessibilidade",
            "tem_alimentacao",
        )
    }
    valores = {"ano": 2025, "dependencia": 3, "localizacao": 1, "matriculas": 300, **infraestrutura}
    valores.update(campos)
    return CensoEscola.objects.create(escola=escola, **valores)


@pytest.fixture
def escola(recife):
    return Escola.objects.create(codigo=26000001, nome="Escola Municipal de Teste", municipio=recife)


def test_censo_nao_aceita_a_mesma_escola_duas_vezes_no_ano(escola):
    criar_censo(escola)
    with pytest.raises(IntegrityError), transaction.atomic():
        criar_censo(escola)


@pytest.mark.parametrize(("campo", "valor"), [("dependencia", 5), ("localizacao", 3), ("matriculas", -1)])
def test_censo_recusa_codigos_e_quantidades_invalidos(escola, campo, valor):
    with pytest.raises(IntegrityError), transaction.atomic():
        criar_censo(escola, **{campo: valor})


def test_censo_aceita_matricula_nula(escola):
    """Escolas só com atividade complementar não têm matrícula (nulo, não zero)."""
    assert criar_censo(escola, matriculas=None).matriculas is None


def criar_resumo(municipio, **campos):
    contagens = dict.fromkeys(
        (
            "matriculas",
            "matriculas_infantil",
            "matriculas_fundamental",
            "matriculas_medio",
            "matriculas_eja",
            "matriculas_profissional",
            "docentes",
            "turmas",
            "escolas_com_internet_alunos",
            "escolas_com_biblioteca",
            "escolas_com_laboratorio_informatica",
            "escolas_com_laboratorio_ciencias",
            "escolas_com_quadra",
            "escolas_com_agua_potavel",
            "escolas_com_esgoto",
            "escolas_com_acessibilidade",
        ),
        0,
    )
    valores = {"ano": 2025, "rede": Rede.MUNICIPAL, "escolas": 10, **contagens}
    valores.update(campos)
    return ResumoCensoMunicipio.objects.create(municipio=municipio, **valores)


def test_resumo_nao_aceita_mais_escolas_com_recurso_que_o_total(recife):
    with pytest.raises(IntegrityError), transaction.atomic():
        criar_resumo(recife, escolas=10, escolas_com_internet_alunos=11)


def test_resumo_exige_ao_menos_uma_escola(recife):
    with pytest.raises(IntegrityError), transaction.atomic():
        criar_resumo(recife, escolas=0)


def test_resumo_nao_aceita_duplicata_de_municipio_ano_e_rede(recife):
    criar_resumo(recife)
    with pytest.raises(IntegrityError), transaction.atomic():
        criar_resumo(recife)
