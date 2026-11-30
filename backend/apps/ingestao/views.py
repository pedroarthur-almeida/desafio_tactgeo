import logging
from datetime import timedelta

import django_filters
from django.db import DatabaseError, connection
from django.db.models import Max
from django.utils import timezone
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import mixins, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.api import corpo_de_erro

from .models import ExecucaoIngestao, Fonte, SituacaoExecucao
from .serializers import ExecucaoIngestaoSerializer, StatusSerializer

logger = logging.getLogger(__name__)

# A carga completa leva no máximo dezenas de minutos; uma execução "em andamento" mais antiga que
# isto foi interrompida e não deve fazer o dashboard anunciar uma carga em curso.
JANELA_DA_CARGA_EM_ANDAMENTO = timedelta(hours=3)


class ExecucaoFilter(django_filters.FilterSet):
    fonte = django_filters.ChoiceFilter(choices=Fonte.choices)
    situacao = django_filters.ChoiceFilter(choices=SituacaoExecucao.choices)

    class Meta:
        model = ExecucaoIngestao
        fields = ["fonte", "situacao"]


@extend_schema_view(list=extend_schema(summary="Histórico das execuções do ETL (mais recentes primeiro)"))
class ExecucaoIngestaoViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    queryset = ExecucaoIngestao.objects.all()
    serializer_class = ExecucaoIngestaoSerializer
    filterset_class = ExecucaoFilter
    ordering_fields = ["iniciada_em"]
    ordering = ["-iniciada_em"]


class StatusView(APIView):
    """Verificação de saúde: a API responde, o banco responde e quando cada fonte foi atualizada."""

    throttle_classes = []  # usado por monitoramento e pelo healthcheck do container

    @extend_schema(summary="Status da API, do banco e da atualização dos dados", responses=StatusSerializer)
    def get(self, request):
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
            ultimas = dict(
                ExecucaoIngestao.objects.filter(situacao=SituacaoExecucao.SUCESSO)
                .values("fonte")
                .annotate(fim=Max("finalizada_em"))
                .values_list("fonte", "fim")
            )
            # Uma carga interrompida (container derrubado) fica "em andamento" para
            # sempre; só contam as iniciadas há pouco.
            em_andamento = sorted(
                set(
                    ExecucaoIngestao.objects.filter(
                        situacao=SituacaoExecucao.EM_ANDAMENTO,
                        iniciada_em__gte=timezone.now() - JANELA_DA_CARGA_EM_ANDAMENTO,
                    ).values_list("fonte", flat=True)
                )
            )
        except DatabaseError:
            logger.exception("Banco indisponível na verificação de status")
            return Response(
                corpo_de_erro(503, "banco_indisponivel", "O banco de dados não está respondendo."),
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response(
            {
                "api": "ok",
                "banco": "ok",
                "ultima_atualizacao": {fonte: ultimas.get(fonte) for fonte in Fonte.values},
                "em_andamento": em_andamento,
            }
        )
