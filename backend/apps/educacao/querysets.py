"""Filtros reutilizáveis dos indicadores educacionais."""

from django.db import models

from .choices import Rede


class IdebQuerySet(models.QuerySet):
    def da_etapa(self, etapa: str):
        return self.filter(etapa=etapa)

    def da_rede(self, rede: str):
        return self.filter(rede=rede)

    def rede_publica(self):
        return self.filter(rede=Rede.PUBLICA)

    def do_ano(self, ano: int):
        return self.filter(ano=ano)

    def com_resultado(self):
        """Apenas linhas com IDEB divulgado."""
        return self.filter(ideb__isnull=False)


class ResumoCensoQuerySet(models.QuerySet):
    def do_ano(self, ano: int):
        return self.filter(ano=ano)

    def da_rede(self, rede: str):
        return self.filter(rede=rede)

    def da_uf(self, sigla: str):
        return self.filter(municipio__uf__sigla=sigla.upper())
