from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import Usuario


@admin.register(Usuario)
class UsuarioAdmin(UserAdmin):
    pass


class SomenteLeituraAdmin(admin.ModelAdmin):
    """
    Admin apenas para consulta.

    Os dados das fontes só entram pelo ETL (ver docs/decisoes/007-seguranca.md):
    criar, editar ou apagar pelo admin poderia deixá-los diferentes da fonte.
    """

    list_per_page = 50

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
