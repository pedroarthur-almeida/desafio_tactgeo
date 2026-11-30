"""
Testes da carga idempotente: rodar a ingestão de novo não duplica dados, atualiza
o que a fonte corrigiu e remove só o que saiu da fonte, dentro do escopo da carga.
"""

from decimal import Decimal

import pytest
from django.db.models import Q

from apps.educacao.choices import Etapa, Rede
from apps.educacao.models import IdebMunicipal
from apps.ingestao.carga import sincronizar
from apps.socioeconomico.models import FontePopulacao, PopulacaoMunicipio
from apps.territorios.models import ContornoMunicipio, Municipio

pytestmark = pytest.mark.django_db


def populacao(municipio_id, ano, valor):
    return {"municipio_id": municipio_id, "ano": ano, "populacao": valor, "fonte": FontePopulacao.ESTIMATIVA}


@pytest.fixture
def olinda(uf_pe):
    return Municipio.objects.create(codigo=2609600, nome="Olinda", uf=uf_pe)


TABELA_INTEIRA = Q()


def carregar(registros, escopo=TABELA_INTEIRA):
    return sincronizar(PopulacaoMunicipio, registros, campos_unicos=["municipio", "ano"], escopo=escopo)


def test_primeira_carga_insere_tudo(recife, olinda):
    resultado = carregar([populacao(recife.pk, 2024, 1_587_707), populacao(olinda.pk, 2024, 349_976)])

    assert (resultado.inseridas, resultado.atualizadas, resultado.removidas) == (2, 0, 0)
    assert PopulacaoMunicipio.objects.count() == 2


def test_rodar_de_novo_nao_duplica(recife, olinda):
    registros = [populacao(recife.pk, 2024, 1_587_707), populacao(olinda.pk, 2024, 349_976)]
    carregar(registros)

    resultado = carregar(registros)

    assert (resultado.inseridas, resultado.atualizadas, resultado.removidas) == (0, 2, 0)
    assert PopulacaoMunicipio.objects.count() == 2


def test_valor_corrigido_na_fonte_e_atualizado(recife):
    carregar([populacao(recife.pk, 2024, 1_000_000)])

    carregar([populacao(recife.pk, 2024, 1_587_707)])

    assert PopulacaoMunicipio.objects.get().populacao == 1_587_707


def test_registro_que_saiu_da_fonte_e_removido_do_escopo(recife, olinda):
    carregar([populacao(recife.pk, 2024, 1_587_707), populacao(olinda.pk, 2024, 349_976)])

    resultado = carregar([populacao(recife.pk, 2024, 1_587_707)])

    assert resultado.removidas == 1
    assert list(PopulacaoMunicipio.objects.values_list("municipio_id", flat=True)) == [recife.pk]


def test_registros_fora_do_escopo_nao_sao_tocados(recife):
    carregar([populacao(recife.pk, 2021, 1_661_017)], escopo=Q(ano=2021))

    resultado = carregar([populacao(recife.pk, 2024, 1_587_707)], escopo=Q(ano=2024))

    assert resultado.removidas == 0
    assert PopulacaoMunicipio.objects.count() == 2


def test_sem_escopo_nada_e_removido(recife, olinda):
    sincronizar(Municipio, [], campos_unicos=["codigo"])

    assert Municipio.objects.count() == 2


def test_recarga_mantem_a_data_de_criacao_e_atualiza_a_de_atualizacao(recife):
    carregar([populacao(recife.pk, 2024, 1_000_000)])
    primeira = PopulacaoMunicipio.objects.get()

    carregar([populacao(recife.pk, 2024, 1_587_707)])
    segunda = PopulacaoMunicipio.objects.get()

    assert segunda.criado_em == primeira.criado_em
    assert segunda.atualizado_em > primeira.atualizado_em


def test_campo_ausente_do_registro_recebe_o_padrao_do_model(recife):
    """Como no Django: o COPY grava todas as colunas, e as que a fonte não traz ficam com o padrão."""
    registro = {"municipio_id": recife.pk, "etapa": Etapa.ANOS_INICIAIS, "rede": Rede.PUBLICA, "ano": 2025}
    registro["ideb"] = Decimal("5.8")

    sincronizar(IdebMunicipal, [registro], campos_unicos=["municipio", "etapa", "rede", "ano"])

    ideb = IdebMunicipal.objects.get()
    assert ideb.ideb == Decimal("5.8")
    assert ideb.nota_de_avaliacao_estadual is False
    assert ideb.motivo_ausencia == IdebMunicipal._meta.get_field("motivo_ausencia").get_default()


def test_json_e_chave_natural_sao_gravados_como_vieram(recife):
    geometria = {
        "type": "Polygon",
        "coordinates": [[[-34.9, -8.0], [-34.8, -8.0], [-34.8, -8.1], [-34.9, -8.0]]],
    }

    sincronizar(
        ContornoMunicipio, [{"municipio_id": recife.pk, "geometria": geometria}], campos_unicos=["municipio"]
    )

    assert ContornoMunicipio.objects.get(pk=recife.pk).geometria == geometria


def test_campo_inexistente_no_registro_e_recusado(recife):
    with pytest.raises(ValueError, match="campos inexistentes"):
        carregar([{**populacao(recife.pk, 2024, 1), "coluna_que_nao_existe": 1}])
