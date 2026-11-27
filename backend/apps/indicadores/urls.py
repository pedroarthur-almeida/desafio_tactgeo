from django.urls import path

from .views import DesigualdadeView, FichaMunicipioView, ResumoView, TabelaMunicipiosView

urlpatterns = [
    path("indicadores/resumo/", ResumoView.as_view(), name="indicadores-resumo"),
    path("indicadores/municipios/", TabelaMunicipiosView.as_view(), name="indicadores-municipios"),
    path("indicadores/desigualdade/", DesigualdadeView.as_view(), name="indicadores-desigualdade"),
    path(
        "indicadores/municipios/<int:codigo>/",
        FichaMunicipioView.as_view(),
        name="indicadores-ficha-municipio",
    ),
]
