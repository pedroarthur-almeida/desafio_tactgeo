import django_filters

from .models import FontePopulacao, PibMunicipio, PopulacaoMunicipio


class _FiltroBase(django_filters.FilterSet):
    uf = django_filters.CharFilter(
        field_name="municipio__uf__sigla", lookup_expr="iexact", help_text="Ex.: PE"
    )
    municipio = django_filters.NumberFilter(field_name="municipio_id", help_text="Código IBGE do município")
    ano = django_filters.NumberFilter(help_text="Ano exato")
    ano_min = django_filters.NumberFilter(field_name="ano", lookup_expr="gte", help_text="A partir deste ano")
    ano_max = django_filters.NumberFilter(field_name="ano", lookup_expr="lte", help_text="Até este ano")


class PopulacaoFilter(_FiltroBase):
    fonte = django_filters.ChoiceFilter(choices=FontePopulacao.choices)

    class Meta:
        model = PopulacaoMunicipio
        fields = ["uf", "municipio", "ano", "ano_min", "ano_max", "fonte"]


class PibFilter(_FiltroBase):
    class Meta:
        model = PibMunicipio
        fields = ["uf", "municipio", "ano", "ano_min", "ano_max"]
