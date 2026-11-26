from django.contrib import admin

from apps.core.admin import SomenteLeituraAdmin

from .models import UF, Municipio, Regiao


@admin.register(Regiao)
class RegiaoAdmin(SomenteLeituraAdmin):
    list_display = ["codigo", "sigla", "nome"]


@admin.register(UF)
class UFAdmin(SomenteLeituraAdmin):
    list_display = ["codigo", "sigla", "nome", "regiao"]
    list_filter = ["regiao"]
    list_select_related = ["regiao"]


@admin.register(Municipio)
class MunicipioAdmin(SomenteLeituraAdmin):
    list_display = ["codigo", "nome", "uf"]
    list_filter = ["uf__regiao", "uf"]
    list_select_related = ["uf"]
    search_fields = ["nome", "=codigo"]
