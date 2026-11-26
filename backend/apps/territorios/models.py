"""
Divisão territorial de referência (IBGE).

Os códigos do IBGE são usados como chave primária: são estáveis, oficiais e
são a chave que liga todas as fontes de dados (ver docs/dados.md).
"""

from django.db import models

from apps.core.models import ModeloComDatas

from .querysets import MunicipioQuerySet


class Regiao(ModeloComDatas):
    """Grande região do Brasil (Norte, Nordeste, Sudeste, Sul, Centro-Oeste)."""

    codigo = models.PositiveSmallIntegerField("código IBGE", primary_key=True)
    sigla = models.CharField(max_length=2, unique=True)
    nome = models.CharField(max_length=20, unique=True)

    class Meta:
        verbose_name = "região"
        verbose_name_plural = "regiões"
        ordering = ["codigo"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(codigo__gte=1, codigo__lte=5),
                name="regiao_codigo_valido",
            ),
        ]

    def __str__(self) -> str:
        return self.nome


class UF(ModeloComDatas):
    """Unidade da Federação (estados e Distrito Federal)."""

    codigo = models.PositiveSmallIntegerField("código IBGE", primary_key=True)
    sigla = models.CharField(max_length=2, unique=True)
    nome = models.CharField(max_length=30, unique=True)
    regiao = models.ForeignKey(Regiao, on_delete=models.PROTECT, related_name="ufs")

    class Meta:
        verbose_name = "UF"
        verbose_name_plural = "UFs"
        ordering = ["sigla"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(codigo__gte=11, codigo__lte=53),
                name="uf_codigo_valido",
            ),
            models.CheckConstraint(
                condition=models.Q(sigla__regex=r"^[A-Z]{2}$"),
                name="uf_sigla_duas_maiusculas",
            ),
        ]

    def __str__(self) -> str:
        return self.sigla


class Municipio(ModeloComDatas):
    """Município, identificado pelo código IBGE de 7 dígitos."""

    codigo = models.PositiveIntegerField("código IBGE", primary_key=True)
    nome = models.CharField(max_length=60, db_index=True)
    uf = models.ForeignKey(UF, on_delete=models.PROTECT, related_name="municipios")

    objects = MunicipioQuerySet.as_manager()

    class Meta:
        verbose_name = "município"
        verbose_name_plural = "municípios"
        ordering = ["nome"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(codigo__gte=1_000_000, codigo__lte=9_999_999),
                name="municipio_codigo_sete_digitos",
            ),
        ]

    def __str__(self) -> str:
        return self.nome


class ContornoMunicipio(models.Model):
    """
    Contorno geográfico do município (GeoJSON da API de Malhas do IBGE).

    Fica em uma tabela separada (1:1) para que as consultas de municípios não
    carreguem os polígonos, que só o mapa usa.
    """

    municipio = models.OneToOneField(
        Municipio, on_delete=models.CASCADE, primary_key=True, related_name="contorno"
    )
    geometria = models.JSONField("geometria (GeoJSON)")
    atualizado_em = models.DateTimeField("atualizado em", auto_now=True)

    class Meta:
        verbose_name = "contorno de município"
        verbose_name_plural = "contornos de municípios"

    def __str__(self) -> str:
        return f"Contorno de {self.municipio_id}"
