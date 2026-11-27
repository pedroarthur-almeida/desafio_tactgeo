from django.db.models import Prefetch
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import mixins, serializers, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from .choices import Etapa, Rede
from .filters import EscolaFilter, IdebMunicipalFilter, IdebOficialFilter, ResumoCensoFilter
from .models import CensoEscola, Escola, IdebMunicipal, IdebOficial, ResumoCensoMunicipio
from .selectors import edicao_mais_recente_do_ideb, ranking_ideb, totais_censo
from .serializers import (
    EscolaDetalheSerializer,
    EscolaSerializer,
    IdebMunicipalSerializer,
    IdebOficialSerializer,
    RankingIdebSerializer,
    ResumoCensoSerializer,
    TotaisCensoSerializer,
)


class _SomenteLista(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Endpoint de listagem (somente leitura, com filtros e paginação)."""


@extend_schema_view(list=extend_schema(summary="Resultados do IDEB por município (série 2005–2025)"))
class IdebMunicipalViewSet(_SomenteLista):
    queryset = IdebMunicipal.objects.select_related("municipio__uf")
    serializer_class = IdebMunicipalSerializer
    filterset_class = IdebMunicipalFilter
    ordering_fields = ["ideb", "ano", "municipio__nome", "taxa_aprovacao", "nota_media_padronizada"]
    ordering = ["municipio__nome", "etapa", "rede", "ano"]


@extend_schema_view(list=extend_schema(summary="IDEB oficial do Brasil, das regiões e das UFs"))
class IdebOficialViewSet(_SomenteLista):
    queryset = IdebOficial.objects.select_related("regiao", "uf")
    serializer_class = IdebOficialSerializer
    filterset_class = IdebOficialFilter
    ordering_fields = ["ideb", "ano"]
    ordering = ["abrangencia", "regiao__codigo", "uf__sigla", "etapa", "rede", "ano"]


class ParametrosRanking(serializers.Serializer):
    ano = serializers.IntegerField(required=False, min_value=2005, help_text="Padrão: edição mais recente")
    etapa = serializers.ChoiceField(choices=Etapa.choices, default=Etapa.ANOS_INICIAIS)
    rede = serializers.ChoiceField(
        choices=[Rede.PUBLICA, Rede.MUNICIPAL, Rede.ESTADUAL, Rede.FEDERAL], default=Rede.PUBLICA
    )
    uf = serializers.RegexField(r"^[A-Za-z]{2}$", required=False, help_text="Sigla da UF (vazio = Brasil)")
    ordem = serializers.ChoiceField(choices=["melhores", "piores"], default="melhores")
    limite = serializers.IntegerField(default=10, min_value=1, max_value=100)


class RankingIdebResposta(serializers.Serializer):
    total_municipios = serializers.IntegerField()
    resultados = RankingIdebSerializer(many=True)


class RankingIdebView(APIView):
    @extend_schema(
        summary="Ranking de municípios pelo IDEB, com a variação desde a edição anterior",
        parameters=[ParametrosRanking],
        responses=RankingIdebResposta,
    )
    def get(self, request):
        parametros = ParametrosRanking(data=request.query_params)
        parametros.is_valid(raise_exception=True)
        dados = parametros.validated_data
        dados.setdefault("ano", edicao_mais_recente_do_ideb())
        return Response(ranking_ideb(**dados))


@extend_schema_view(list=extend_schema(summary="Censo Escolar: totais por município, ano e rede"))
class ResumoCensoViewSet(_SomenteLista):
    queryset = ResumoCensoMunicipio.objects.select_related("municipio__uf")
    serializer_class = ResumoCensoSerializer
    filterset_class = ResumoCensoFilter
    ordering_fields = ["ano", "matriculas", "escolas", "municipio__nome"]
    ordering = ["municipio__nome", "ano", "rede"]


class ParametrosTotais(serializers.Serializer):
    rede = serializers.ChoiceField(choices=Rede.choices, default=Rede.TOTAL)
    uf = serializers.RegexField(r"^[A-Za-z]{2}$", required=False, help_text="Sigla da UF (vazio = Brasil)")
    municipio = serializers.IntegerField(required=False, help_text="Código IBGE do município")


class TotaisCensoView(APIView):
    @extend_schema(
        summary="Censo Escolar: evolução dos totais (Brasil, UF ou município)",
        parameters=[ParametrosTotais],
        responses=TotaisCensoSerializer(many=True),
    )
    def get(self, request):
        parametros = ParametrosTotais(data=request.query_params)
        parametros.is_valid(raise_exception=True)
        return Response(totais_censo(**parametros.validated_data))


@extend_schema_view(
    list=extend_schema(summary="Lista as escolas (cadastro)"),
    retrieve=extend_schema(summary="Detalha uma escola com os dados de cada ano do Censo"),
)
class EscolaViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Escola.objects.select_related("municipio__uf")
    filterset_class = EscolaFilter
    lookup_field = "codigo"
    lookup_value_regex = r"\d{8}"
    ordering_fields = ["nome", "codigo"]
    ordering = ["nome"]

    def get_queryset(self):
        consulta = super().get_queryset()
        if self.action == "retrieve":
            consulta = consulta.prefetch_related(
                Prefetch("censos", queryset=CensoEscola.objects.order_by("ano"))
            )
        return consulta

    def get_serializer_class(self):
        return EscolaDetalheSerializer if self.action == "retrieve" else EscolaSerializer
