from django.contrib import admin

from apps.core.admin import SomenteLeituraAdmin

from .models import CensoEscola, Escola, IdebMunicipal, IdebOficial, ResumoCensoMunicipio


@admin.register(IdebMunicipal)
class IdebMunicipalAdmin(SomenteLeituraAdmin):
    list_display = ["municipio", "etapa", "rede", "ano", "ideb", "meta", "motivo_ausencia"]
    list_filter = ["ano", "etapa", "rede", "municipio__uf"]
    list_select_related = ["municipio"]
    search_fields = ["municipio__nome", "=municipio__codigo"]


@admin.register(IdebOficial)
class IdebOficialAdmin(SomenteLeituraAdmin):
    list_display = ["abrangencia", "regiao", "uf", "etapa", "rede", "ano", "ideb", "meta"]
    list_filter = ["abrangencia", "ano", "etapa", "rede"]
    list_select_related = ["regiao", "uf"]


@admin.register(Escola)
class EscolaAdmin(SomenteLeituraAdmin):
    list_display = ["codigo", "nome", "municipio"]
    list_filter = ["municipio__uf"]
    list_select_related = ["municipio"]
    search_fields = ["nome", "=codigo", "municipio__nome"]


@admin.register(CensoEscola)
class CensoEscolaAdmin(SomenteLeituraAdmin):
    list_display = ["escola", "ano", "dependencia", "localizacao", "matriculas", "tem_internet_alunos"]
    list_filter = ["ano", "dependencia", "localizacao", "tem_internet_alunos"]
    list_select_related = ["escola"]
    search_fields = ["escola__nome", "=escola__codigo"]


@admin.register(ResumoCensoMunicipio)
class ResumoCensoMunicipioAdmin(SomenteLeituraAdmin):
    list_display = ["municipio", "ano", "rede", "escolas", "matriculas", "escolas_com_internet_alunos"]
    list_filter = ["ano", "rede", "municipio__uf"]
    list_select_related = ["municipio"]
    search_fields = ["municipio__nome", "=municipio__codigo"]
