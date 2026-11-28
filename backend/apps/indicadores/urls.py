from django.urls import path

from .views import (
    CoberturaView,
    DesigualdadeView,
    FichaMunicipioView,
    MatriculasView,
    ResumoView,
    TabelaMunicipiosView,
    TrajetoriaView,
)

urlpatterns = [
    path("indicadores/resumo/", ResumoView.as_view(), name="indicadores-resumo"),
    path("indicadores/municipios/", TabelaMunicipiosView.as_view(), name="indicadores-municipios"),
    path("indicadores/desigualdade/", DesigualdadeView.as_view(), name="indicadores-desigualdade"),
    path("indicadores/trajetoria/", TrajetoriaView.as_view(), name="indicadores-trajetoria"),
    path("indicadores/cobertura/", CoberturaView.as_view(), name="indicadores-cobertura"),
    path("indicadores/matriculas/", MatriculasView.as_view(), name="indicadores-matriculas"),
    path(
        "indicadores/municipios/<int:codigo>/",
        FichaMunicipioView.as_view(),
        name="indicadores-ficha-municipio",
    ),
]
