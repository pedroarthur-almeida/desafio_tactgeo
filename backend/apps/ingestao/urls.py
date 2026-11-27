from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import ExecucaoIngestaoViewSet, StatusView

router = DefaultRouter(trailing_slash=True)
router.include_root_view = False
router.register("ingestao/execucoes", ExecucaoIngestaoViewSet, basename="execucao")

urlpatterns = [
    path("status/", StatusView.as_view(), name="status"),
    *router.urls,
]
