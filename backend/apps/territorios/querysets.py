from django.db import models


class MunicipioQuerySet(models.QuerySet):
    def com_uf(self):
        """Traz UF e região na mesma consulta (evita uma consulta por linha)."""
        return self.select_related("uf", "uf__regiao")

    def da_uf(self, sigla: str):
        return self.filter(uf__sigla=sigla.upper())
