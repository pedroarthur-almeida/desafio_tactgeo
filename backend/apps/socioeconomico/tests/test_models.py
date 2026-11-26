import pytest
from django.db import IntegrityError, transaction

from apps.socioeconomico.models import FontePopulacao, PibMunicipio, PopulacaoMunicipio


def test_populacao_nao_aceita_dois_valores_no_mesmo_ano(recife):
    PopulacaoMunicipio.objects.create(
        municipio=recife, ano=2022, populacao=1_488_920, fonte=FontePopulacao.CENSO
    )
    with pytest.raises(IntegrityError), transaction.atomic():
        PopulacaoMunicipio.objects.create(
            municipio=recife, ano=2022, populacao=1_500_000, fonte=FontePopulacao.ESTIMATIVA
        )


@pytest.mark.parametrize(("campo", "valor"), [("populacao", 0), ("fonte", "CHUTE")])
def test_populacao_recusa_valores_invalidos(recife, campo, valor):
    valores = {"ano": 2024, "populacao": 1_587_707, "fonte": FontePopulacao.ESTIMATIVA, campo: valor}
    with pytest.raises(IntegrityError), transaction.atomic():
        PopulacaoMunicipio.objects.create(municipio=recife, **valores)


def test_pib_nao_aceita_valor_negativo_ou_zero(recife):
    with pytest.raises(IntegrityError), transaction.atomic():
        PibMunicipio.objects.create(municipio=recife, ano=2023, pib=0)


def test_pib_nao_aceita_dois_valores_no_mesmo_ano(recife):
    PibMunicipio.objects.create(municipio=recife, ano=2023, pib=66_351_305_000)
    with pytest.raises(IntegrityError), transaction.atomic():
        PibMunicipio.objects.create(municipio=recife, ano=2023, pib=1)
