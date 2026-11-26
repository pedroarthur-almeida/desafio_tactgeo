"""Dados de apoio (fixtures) compartilhados pelos testes de todos os apps."""

import pytest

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
