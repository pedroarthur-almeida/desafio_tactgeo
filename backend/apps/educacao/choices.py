"""Categorias usadas pelos indicadores educacionais."""

from django.db import models


class Etapa(models.TextChoices):
    ANOS_INICIAIS = "AI", "Anos iniciais do ensino fundamental"
    ANOS_FINAIS = "AF", "Anos finais do ensino fundamental"
    ENSINO_MEDIO = "EM", "Ensino médio"


class Rede(models.TextChoices):
    """
    Rede de ensino.

    PUBLICA e TOTAL são agregados publicados pelas fontes (ou calculados no
    ETL): PUBLICA = FEDERAL + ESTADUAL + MUNICIPAL; TOTAL = PUBLICA + PRIVADA.
    Nunca somar uma linha agregada com as redes que ela já contém.
    """

    FEDERAL = "FEDERAL", "Federal"
    ESTADUAL = "ESTADUAL", "Estadual"
    MUNICIPAL = "MUNICIPAL", "Municipal"
    PRIVADA = "PRIVADA", "Privada"
    PUBLICA = "PUBLICA", "Pública (federal + estadual + municipal)"
    TOTAL = "TOTAL", "Total (pública + privada)"


class MotivoAusencia(models.TextChoices):
    """Motivo informado pelo INEP quando o resultado do SAEB/IDEB não é divulgado."""

    PARTICIPACAO_INSUFICIENTE = "PARTICIPACAO_INSUFICIENTE", "Participação insuficiente no SAEB (ND)"
    NAO_DIVULGACAO_SOLICITADA = "NAO_DIVULGACAO_SOLICITADA", "Não divulgação solicitada (ND*)"
    EXTRAVIO_DE_PROVAS = "EXTRAVIO_DE_PROVAS", "Extravio de provas (ND***)"


class AbrangenciaIdeb(models.TextChoices):
    BRASIL = "BRASIL", "Brasil"
    REGIAO = "REGIAO", "Região"
    UF = "UF", "UF"


class Dependencia(models.IntegerChoices):
    """Dependência administrativa da escola (códigos do Censo Escolar)."""

    FEDERAL = 1, "Federal"
    ESTADUAL = 2, "Estadual"
    MUNICIPAL = 3, "Municipal"
    PRIVADA = 4, "Privada"


class Localizacao(models.IntegerChoices):
    """Localização da escola (códigos do Censo Escolar)."""

    URBANA = 1, "Urbana"
    RURAL = 2, "Rural"
