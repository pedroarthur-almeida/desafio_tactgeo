from django.contrib import admin

from apps.core.admin import SomenteLeituraAdmin

from .models import PibMunicipio, PopulacaoMunicipio


@admin.register(PopulacaoMunicipio)
class PopulacaoMunicipioAdmin(SomenteLeituraAdmin):
    list_display = ["municipio", "ano", "populacao", "fonte"]
    list_filter = ["ano", "fonte", "municipio__uf"]
    list_select_related = ["municipio"]
    search_fields = ["municipio__nome", "=municipio__codigo"]


@admin.register(PibMunicipio)
class PibMunicipioAdmin(SomenteLeituraAdmin):
    list_display = ["municipio", "ano", "pib"]
    list_filter = ["ano", "municipio__uf"]
    list_select_related = ["municipio"]
    search_fields = ["municipio__nome", "=municipio__codigo"]
