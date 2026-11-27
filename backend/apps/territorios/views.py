from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .filters import MunicipioFilter, UFFilter
from .models import UF, Municipio, Regiao
from .selectors import contornos_geojson
from .serializers import MunicipioSerializer, RegiaoSerializer, UFSerializer


@extend_schema_view(
    list=extend_schema(summary="Lista as regiões"),
    retrieve=extend_schema(summary="Detalha uma região pela sigla"),
)
class RegiaoViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Regiao.objects.all()
    serializer_class = RegiaoSerializer
    lookup_field = "sigla"
    pagination_class = None
    filter_backends = []

    def get_object(self):
        # Aceita a sigla em minúsculas (/regioes/ne/).
        self.kwargs[self.lookup_field] = self.kwargs[self.lookup_field].upper()
        return super().get_object()


@extend_schema_view(
    list=extend_schema(summary="Lista as UFs"),
    retrieve=extend_schema(summary="Detalha uma UF pela sigla"),
)
class UFViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = UF.objects.select_related("regiao")
    serializer_class = UFSerializer
    filterset_class = UFFilter
    lookup_field = "sigla"
    pagination_class = None
    ordering_fields = ["sigla", "nome", "codigo"]

    def get_object(self):
        # Aceita a sigla em minúsculas (/ufs/pe/).
        self.kwargs[self.lookup_field] = self.kwargs[self.lookup_field].upper()
        return super().get_object()


class _ParametroUF(serializers.Serializer):
    uf = serializers.RegexField(r"^[A-Za-z]{2}$", required=False, help_text="Sigla da UF (vazio = Brasil)")


@extend_schema_view(
    list=extend_schema(summary="Lista os municípios (com filtros e busca por nome)"),
    retrieve=extend_schema(summary="Detalha um município pelo código IBGE"),
)
class MunicipioViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Municipio.objects.com_uf()
    serializer_class = MunicipioSerializer
    filterset_class = MunicipioFilter
    lookup_field = "codigo"
    lookup_value_regex = r"\d{7}"
    ordering_fields = ["nome", "codigo"]
    ordering = ["nome"]

    @extend_schema(
        summary="Contornos dos municípios (GeoJSON) para o mapa",
        parameters=[OpenApiParameter("uf", OpenApiTypes.STR, description="Sigla da UF (vazio = Brasil)")],
        responses={200: OpenApiTypes.OBJECT},
    )
    @action(detail=False, pagination_class=None, filter_backends=[])
    def contornos(self, request):
        parametros = _ParametroUF(data=request.query_params)
        parametros.is_valid(raise_exception=True)
        return Response(contornos_geojson(parametros.validated_data.get("uf")))
