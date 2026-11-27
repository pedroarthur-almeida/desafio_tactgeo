"""
Rotas do projeto.

- /admin/: administração do Django (inspeção dos dados carregados).
- /api/v1/: API REST, somente leitura. A versão no caminho permite evoluir a
  API sem quebrar quem já a consome.
- /api/docs/ e /api/redoc/: documentação interativa (OpenAPI), gerada a partir
  do código; /api/schema/: o esquema OpenAPI em si.
"""

from django.contrib import admin
from django.urls import include, path, re_path
from django.utils.csp import CSP
from django.views.decorators.csp import csp_override
from drf_spectacular.views import SpectacularAPIView, SpectacularRedocView, SpectacularSwaggerSplitView

from apps.core.api import rota_nao_encontrada

# A documentação interativa precisa de estilos inline e de imagens embutidas.
# A política mais flexível vale só para estas páginas; o resto do site segue a
# política rígida definida em settings (SECURE_CSP).
CSP_DA_DOCUMENTACAO = {
    "default-src": [CSP.SELF],
    "script-src": [CSP.SELF],
    "style-src": [CSP.SELF, CSP.UNSAFE_INLINE],
    "img-src": [CSP.SELF, "data:"],
    "worker-src": [CSP.SELF, "blob:"],
    "object-src": [CSP.NONE],
    "frame-ancestors": [CSP.NONE],
}

api_v1 = [
    path("", include("apps.territorios.urls")),
    path("", include("apps.educacao.urls")),
    path("", include("apps.socioeconomico.urls")),
    path("", include("apps.indicadores.urls")),
    path("", include("apps.ingestao.urls")),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include(api_v1)),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path(
        "api/docs/",
        csp_override(CSP_DA_DOCUMENTACAO)(SpectacularSwaggerSplitView.as_view(url_name="schema")),
        name="docs",
    ),
    path(
        "api/redoc/",
        csp_override(CSP_DA_DOCUMENTACAO)(SpectacularRedocView.as_view(url_name="schema")),
        name="redoc",
    ),
    # Qualquer outro endereço em /api/ responde 404 no formato padrão (JSON),
    # inclusive em desenvolvimento (o handler404 só vale com DEBUG desligado).
    re_path(r"^api/", rota_nao_encontrada),
]

handler404 = "apps.core.api.rota_nao_encontrada"
