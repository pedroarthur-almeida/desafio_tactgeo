from django.db import models
from django.db.models import ExpressionWrapper, F, FloatField, OuterRef, Subquery


class PibQuerySet(models.QuerySet):
    def com_per_capita(self):
        """
        Anota a população do mesmo ano e o PIB per capita (R$ por habitante).

        Anos sem população publicada (2007, 2010, 2023) ficam com per capita
        nulo: não há interpolação (docs/decisoes/004).
        """
        from .models import PopulacaoMunicipio

        populacao = PopulacaoMunicipio.objects.filter(
            municipio_id=OuterRef("municipio_id"), ano=OuterRef("ano")
        ).values("populacao")[:1]
        return self.annotate(populacao=Subquery(populacao)).annotate(
            pib_per_capita=ExpressionWrapper(F("pib") * 1.0 / F("populacao"), output_field=FloatField())
        )
