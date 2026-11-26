from django.contrib import admin

from apps.core.admin import SomenteLeituraAdmin

from .models import ExecucaoIngestao


@admin.register(ExecucaoIngestao)
class ExecucaoIngestaoAdmin(SomenteLeituraAdmin):
    list_display = [
        "fonte",
        "situacao",
        "iniciada_em",
        "finalizada_em",
        "linhas_lidas",
        "linhas_inseridas",
        "linhas_atualizadas",
        "linhas_descartadas",
    ]
    list_filter = ["fonte", "situacao"]
    date_hierarchy = "iniciada_em"
