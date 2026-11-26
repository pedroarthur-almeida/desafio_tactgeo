"""
Rotas do projeto.

- /admin/: administração do Django (inspeção dos dados carregados).
- /api/v1/: API REST (etapa 5). A versão no caminho permite evoluir a API
  sem quebrar quem já a consome.
"""

from django.contrib import admin
from django.urls import path

urlpatterns = [
    path("admin/", admin.site.urls),
]
