"""
Indicadores demográficos e econômicos dos municípios (IBGE/SIDRA).

O PIB per capita não é armazenado: é calculado nas consultas, dividindo o PIB
pela população do mesmo ano (evita guardar um valor que poderia ficar
inconsistente com as duas colunas de origem).
"""

from django.db import models
from django.db.models import Q

from apps.core.models import ModeloComDatas
from apps.territorios.models import Municipio

from .querysets import PibQuerySet


class FontePopulacao(models.TextChoices):
    ESTIMATIVA = "ESTIMATIVA", "Estimativa populacional (SIDRA 6579)"
    CENSO = "CENSO", "Censo Demográfico (SIDRA 4709)"


class PopulacaoMunicipio(ModeloComDatas):
    """População residente do município em um ano."""

    municipio = models.ForeignKey(Municipio, on_delete=models.PROTECT, related_name="populacoes")
    ano = models.PositiveSmallIntegerField()
    populacao = models.PositiveIntegerField("população residente")
    fonte = models.CharField(max_length=10, choices=FontePopulacao.choices)

    class Meta:
        verbose_name = "população do município"
        verbose_name_plural = "populações dos municípios"
        ordering = ["municipio", "ano"]
        constraints = [
            models.UniqueConstraint(fields=["municipio", "ano"], name="populacao_unica_por_municipio_ano"),
            models.CheckConstraint(condition=Q(populacao__gt=0), name="populacao_positiva"),
            models.CheckConstraint(condition=Q(ano__gte=1990), name="populacao_ano_valido"),
            models.CheckConstraint(
                condition=Q(fonte__in=FontePopulacao.values), name="populacao_fonte_valida"
            ),
        ]

    def __str__(self) -> str:
        return f"População {self.ano} – {self.municipio_id}"


class PibMunicipio(ModeloComDatas):
    """PIB a preços correntes do município em um ano, em reais."""

    municipio = models.ForeignKey(Municipio, on_delete=models.PROTECT, related_name="pibs")
    ano = models.PositiveSmallIntegerField()
    pib = models.BigIntegerField(
        "PIB a preços correntes (R$)",
        help_text="O SIDRA publica em mil reais; o ETL converte para reais.",
    )

    objects = PibQuerySet.as_manager()

    class Meta:
        verbose_name = "PIB do município"
        verbose_name_plural = "PIBs dos municípios"
        ordering = ["municipio", "ano"]
        constraints = [
            models.UniqueConstraint(fields=["municipio", "ano"], name="pib_unico_por_municipio_ano"),
            models.CheckConstraint(condition=Q(pib__gt=0), name="pib_positivo"),
            models.CheckConstraint(condition=Q(ano__gte=1990), name="pib_ano_valido"),
        ]

    def __str__(self) -> str:
        return f"PIB {self.ano} – {self.municipio_id}"
