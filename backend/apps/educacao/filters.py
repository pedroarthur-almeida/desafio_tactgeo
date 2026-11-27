import django_filters

from .choices import AbrangenciaIdeb, Etapa, Rede
from .models import Escola, IdebMunicipal, IdebOficial, ResumoCensoMunicipio


class _FiltroDeAnos(django_filters.FilterSet):
    ano = django_filters.NumberFilter(help_text="Ano exato")
    ano_min = django_filters.NumberFilter(field_name="ano", lookup_expr="gte", help_text="A partir deste ano")
    ano_max = django_filters.NumberFilter(field_name="ano", lookup_expr="lte", help_text="Até este ano")


class IdebMunicipalFilter(_FiltroDeAnos):
    uf = django_filters.CharFilter(
        field_name="municipio__uf__sigla", lookup_expr="iexact", help_text="Ex.: PE"
    )
    municipio = django_filters.NumberFilter(field_name="municipio_id", help_text="Código IBGE do município")
    etapa = django_filters.ChoiceFilter(choices=Etapa.choices)
    rede = django_filters.ChoiceFilter(choices=Rede.choices)
    com_resultado = django_filters.BooleanFilter(
        field_name="ideb", lookup_expr="isnull", exclude=True, help_text="true = só linhas com IDEB divulgado"
    )

    class Meta:
        model = IdebMunicipal
        fields = ["uf", "municipio", "etapa", "rede", "ano", "ano_min", "ano_max", "com_resultado"]


class IdebOficialFilter(_FiltroDeAnos):
    abrangencia = django_filters.ChoiceFilter(choices=AbrangenciaIdeb.choices)
    uf = django_filters.CharFilter(field_name="uf__sigla", lookup_expr="iexact", help_text="Ex.: PE")
    regiao = django_filters.CharFilter(field_name="regiao__sigla", lookup_expr="iexact", help_text="Ex.: NE")
    etapa = django_filters.ChoiceFilter(choices=Etapa.choices)
    rede = django_filters.ChoiceFilter(choices=Rede.choices)

    class Meta:
        model = IdebOficial
        fields = ["abrangencia", "uf", "regiao", "etapa", "rede", "ano", "ano_min", "ano_max"]


class ResumoCensoFilter(_FiltroDeAnos):
    uf = django_filters.CharFilter(
        field_name="municipio__uf__sigla", lookup_expr="iexact", help_text="Ex.: PE"
    )
    municipio = django_filters.NumberFilter(field_name="municipio_id", help_text="Código IBGE do município")
    rede = django_filters.ChoiceFilter(choices=Rede.choices)

    class Meta:
        model = ResumoCensoMunicipio
        fields = ["uf", "municipio", "rede", "ano", "ano_min", "ano_max"]


class EscolaFilter(django_filters.FilterSet):
    uf = django_filters.CharFilter(
        field_name="municipio__uf__sigla", lookup_expr="iexact", help_text="Ex.: PE"
    )
    municipio = django_filters.NumberFilter(field_name="municipio_id", help_text="Código IBGE do município")
    busca = django_filters.CharFilter(field_name="nome", lookup_expr="icontains", help_text="Parte do nome")

    class Meta:
        model = Escola
        fields = ["uf", "municipio", "busca"]
