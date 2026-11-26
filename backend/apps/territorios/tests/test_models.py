import pytest
from django.db import IntegrityError, transaction
from django.db.models import ProtectedError

from apps.territorios.models import UF, Municipio


@pytest.mark.parametrize("codigo", [261160, 26116060])
def test_municipio_exige_codigo_de_sete_digitos(uf_pe, codigo):
    with pytest.raises(IntegrityError), transaction.atomic():
        Municipio.objects.create(codigo=codigo, nome="Inválido", uf=uf_pe)


def test_uf_exige_sigla_com_duas_maiusculas(regiao_nordeste):
    with pytest.raises(IntegrityError), transaction.atomic():
        UF.objects.create(codigo=25, sigla="pb", nome="Paraíba", regiao=regiao_nordeste)


def test_uf_com_municipios_nao_pode_ser_apagada(recife):
    with pytest.raises(ProtectedError):
        recife.uf.delete()


def test_filtra_municipios_pela_sigla_da_uf(recife, regiao_nordeste):
    paraiba = UF.objects.create(codigo=25, sigla="PB", nome="Paraíba", regiao=regiao_nordeste)
    Municipio.objects.create(codigo=2507507, nome="João Pessoa", uf=paraiba)

    assert list(Municipio.objects.da_uf("pe")) == [recife]
