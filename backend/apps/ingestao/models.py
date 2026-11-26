"""
Registro das execuções do ETL.

Cada execução de uma fonte gera uma linha, com início, fim, situação,
contagens e o motivo de cada linha descartada. É o histórico da ingestão
(diferencial "registro de logs do processo de ingestão"), consultável pelo
admin e pela API.
"""

from django.db import models
from django.db.models import F, Q


class Fonte(models.TextChoices):
    IBGE_LOCALIDADES = "IBGE_LOCALIDADES", "IBGE – Localidades"
    IBGE_MALHAS = "IBGE_MALHAS", "IBGE – Malhas"
    IBGE_POPULACAO = "IBGE_POPULACAO", "IBGE – População (SIDRA)"
    IBGE_PIB = "IBGE_PIB", "IBGE – PIB dos municípios (SIDRA)"
    INEP_IDEB_MUNICIPIOS = "INEP_IDEB_MUNICIPIOS", "INEP – IDEB por município"
    INEP_IDEB_OFICIAL = "INEP_IDEB_OFICIAL", "INEP – IDEB oficial (Brasil, regiões, UFs)"
    INEP_CENSO_ESCOLAR = "INEP_CENSO_ESCOLAR", "INEP – Censo Escolar"


class SituacaoExecucao(models.TextChoices):
    EM_ANDAMENTO = "EM_ANDAMENTO", "Em andamento"
    SUCESSO = "SUCESSO", "Sucesso"
    SEM_ALTERACOES = "SEM_ALTERACOES", "Sem alterações (fonte igual à da última carga)"
    FALHA = "FALHA", "Falha"


class ExecucaoIngestao(models.Model):
    """Uma execução do ETL para uma fonte."""

    fonte = models.CharField(max_length=30, choices=Fonte.choices)
    situacao = models.CharField(
        max_length=20, choices=SituacaoExecucao.choices, default=SituacaoExecucao.EM_ANDAMENTO
    )
    iniciada_em = models.DateTimeField(auto_now_add=True)
    finalizada_em = models.DateTimeField(null=True, blank=True)

    parametros = models.JSONField(
        "parâmetros", default=dict, blank=True, help_text="Ex.: anos processados, URL de origem."
    )
    hash_arquivo = models.CharField(
        "hash SHA-256 da origem",
        max_length=64,
        blank=True,
        help_text="Hash dos arquivos ou respostas de origem: se for igual ao da última carga "
        "bem-sucedida, a fonte não mudou e a carga é pulada.",
    )

    linhas_lidas = models.PositiveIntegerField(default=0)
    linhas_inseridas = models.PositiveIntegerField(default=0)
    linhas_atualizadas = models.PositiveIntegerField(default=0)
    linhas_removidas = models.PositiveIntegerField(
        default=0, help_text="Registros que deixaram de existir na fonte e foram removidos."
    )
    linhas_descartadas = models.PositiveIntegerField(default=0)
    descartes_por_motivo = models.JSONField(
        default=dict, blank=True, help_text='Ex.: {"municipio_inexistente": 2}.'
    )
    mensagem_erro = models.TextField("mensagem de erro", blank=True)

    class Meta:
        verbose_name = "execução da ingestão"
        verbose_name_plural = "execuções da ingestão"
        ordering = ["-iniciada_em"]
        constraints = [
            models.CheckConstraint(condition=Q(fonte__in=Fonte.values), name="execucao_fonte_valida"),
            models.CheckConstraint(
                condition=Q(situacao__in=SituacaoExecucao.values), name="execucao_situacao_valida"
            ),
            models.CheckConstraint(
                condition=Q(finalizada_em__isnull=True) | Q(finalizada_em__gte=F("iniciada_em")),
                name="execucao_fim_depois_do_inicio",
            ),
            # Uma execução só termina com data de fim; em andamento, sem.
            models.CheckConstraint(
                condition=(
                    Q(situacao=SituacaoExecucao.EM_ANDAMENTO, finalizada_em__isnull=True)
                    | Q(~Q(situacao=SituacaoExecucao.EM_ANDAMENTO), finalizada_em__isnull=False)
                ),
                name="execucao_situacao_coerente_com_fim",
            ),
        ]
        indexes = [
            models.Index(fields=["fonte", "-iniciada_em"], name="execucao_fonte_inicio_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.get_fonte_display()} – {self.iniciada_em:%d/%m/%Y %H:%M} ({self.situacao})"

    @property
    def duracao(self):
        if self.finalizada_em is None:
            return None
        return self.finalizada_em - self.iniciada_em
