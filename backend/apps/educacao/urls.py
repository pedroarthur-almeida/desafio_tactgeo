from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    EscolaViewSet,
    IdebMunicipalViewSet,
    IdebOficialViewSet,
    RankingIdebView,
    ResumoCensoViewSet,
    TotaisCensoView,
)

router = DefaultRouter(trailing_slash=True)
router.include_root_view = False
router.register("ideb/municipios", IdebMunicipalViewSet, basename="ideb-municipal")
router.register("ideb/oficial", IdebOficialViewSet, basename="ideb-oficial")
router.register("censo/municipios", ResumoCensoViewSet, basename="censo-municipio")
router.register("escolas", EscolaViewSet, basename="escola")

urlpatterns = [
    path("ideb/ranking/", RankingIdebView.as_view(), name="ideb-ranking"),
    path("censo/totais/", TotaisCensoView.as_view(), name="censo-totais"),
    *router.urls,
]
