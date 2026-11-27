from django.urls import path

from .views import FichaMunicipioView, ResumoView, TabelaMunicipiosView

urlpatterns = [
    path("indicadores/resumo/", ResumoView.as_view(), name="indicadores-resumo"),
    path("indicadores/municipios/", TabelaMunicipiosView.as_view(), name="indicadores-municipios"),
    path(
        "indicadores/municipios/<int:codigo>/",
        FichaMunicipioView.as_view(),
        name="indicadores-ficha-municipio",
    ),
]
