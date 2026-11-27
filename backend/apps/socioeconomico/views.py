from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import mixins, viewsets

from .filters import PibFilter, PopulacaoFilter
from .models import PibMunicipio, PopulacaoMunicipio
from .serializers import PibSerializer, PopulacaoSerializer


@extend_schema_view(list=extend_schema(summary="População dos municípios por ano"))
class PopulacaoViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    queryset = PopulacaoMunicipio.objects.select_related("municipio__uf")
    serializer_class = PopulacaoSerializer
    filterset_class = PopulacaoFilter
    ordering_fields = ["ano", "populacao", "municipio__nome"]
    ordering = ["municipio__nome", "ano"]


@extend_schema_view(list=extend_schema(summary="PIB dos municípios por ano, com PIB per capita"))
class PibViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    queryset = PibMunicipio.objects.select_related("municipio__uf").com_per_capita()
    serializer_class = PibSerializer
    filterset_class = PibFilter
    ordering_fields = ["ano", "pib", "pib_per_capita", "municipio__nome"]
    ordering = ["municipio__nome", "ano"]
