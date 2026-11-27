import django_filters

from .models import UF, Municipio


class UFFilter(django_filters.FilterSet):
    regiao = django_filters.CharFilter(field_name="regiao__sigla", lookup_expr="iexact", help_text="Ex.: NE")

    class Meta:
        model = UF
        fields = ["regiao"]


class MunicipioFilter(django_filters.FilterSet):
    uf = django_filters.CharFilter(field_name="uf__sigla", lookup_expr="iexact", help_text="Sigla. Ex.: PE")
    regiao = django_filters.CharFilter(
        field_name="uf__regiao__sigla", lookup_expr="iexact", help_text="Ex.: NE"
    )
    busca = django_filters.CharFilter(field_name="nome", lookup_expr="icontains", help_text="Parte do nome")

    class Meta:
        model = Municipio
        fields = ["uf", "regiao", "busca"]
