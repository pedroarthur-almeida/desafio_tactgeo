"""
Indicadores educacionais (INEP): IDEB e Censo Escolar.

Organização (ver docs/modelagem.md):

- IDEB: os mesmos indicadores em dois níveis, com uma base abstrata comum:
  - IdebMunicipal: por município, etapa, rede e ano;
  - IdebOficial: valores oficiais do Brasil, das regiões e das UFs
    (ponderados pelo INEP; não equivalem à média dos municípios).
- Censo Escolar: em dois níveis:
  - Escola e CensoEscola: o detalhe, uma linha por escola e ano;
  - ResumoCensoMunicipio: totais por município, ano e rede, calculados pelo
    ETL a partir do detalhe, para consultas e agregações rápidas.
"""

from django.db import models
from django.db.models import F, Q
from django.db.models.functions import Mod
from django.db.models.lookups import Exact

from apps.core.models import ModeloComDatas
from apps.territorios.models import UF, Municipio, Regiao

from .choices import AbrangenciaIdeb, Dependencia, Etapa, Localizacao, MotivoAusencia, Rede
from .querysets import IdebQuerySet, ResumoCensoQuerySet

# ---------------------------------------------------------------------------
# IDEB
# ---------------------------------------------------------------------------


class IndicadoresIdeb(ModeloComDatas):
    """
    Campos comuns aos resultados do IDEB (base abstrata, sem tabela própria).

    IDEB = nota média padronizada (SAEB) × indicador de rendimento (fluxo).
    Valores ausentes ficam nulos; quando o INEP informa o motivo da ausência,
    ele fica em `motivo_ausencia`.
    """

    etapa = models.CharField(max_length=2, choices=Etapa.choices)
    rede = models.CharField(max_length=10, choices=Rede.choices)
    ano = models.PositiveSmallIntegerField()

    ideb = models.DecimalField("IDEB", max_digits=3, decimal_places=1, null=True, blank=True)
    meta = models.DecimalField(
        "meta do IDEB",
        max_digits=3,
        decimal_places=1,
        null=True,
        blank=True,
        help_text="Meta do 1º ciclo do IDEB; existe apenas até 2021.",
    )
    taxa_aprovacao = models.DecimalField(
        "taxa de aprovação (%)", max_digits=4, decimal_places=1, null=True, blank=True
    )
    indicador_rendimento = models.DecimalField(
        "indicador de rendimento (0 a 1)", max_digits=7, decimal_places=6, null=True, blank=True
    )
    nota_matematica = models.DecimalField(
        "proficiência em matemática (SAEB)", max_digits=6, decimal_places=2, null=True, blank=True
    )
    nota_portugues = models.DecimalField(
        "proficiência em língua portuguesa (SAEB)", max_digits=6, decimal_places=2, null=True, blank=True
    )
    nota_media_padronizada = models.DecimalField(
        "nota média padronizada (0 a 10)", max_digits=8, decimal_places=6, null=True, blank=True
    )
    motivo_ausencia = models.CharField(
        "motivo da ausência do resultado",
        max_length=30,
        choices=MotivoAusencia.choices,
        blank=True,
    )
    nota_de_avaliacao_estadual = models.BooleanField(
        "nota calculada a partir de avaliação estadual",
        default=False,
        help_text="Marcado com asterisco pelo INEP: média calculada com as avaliações "
        "estaduais por extravio das provas do SAEB.",
    )

    objects = IdebQuerySet.as_manager()

    class Meta:
        abstract = True
        constraints = [
            # Edições do IDEB: a cada dois anos, a partir de 2005 (anos ímpares).
            # As opções (choices) só são validadas pelo Django; estas restrições
            # garantem os mesmos valores no próprio banco.
            models.CheckConstraint(condition=Q(etapa__in=Etapa.values), name="%(class)s_etapa_valida"),
            models.CheckConstraint(condition=Q(rede__in=Rede.values), name="%(class)s_rede_valida"),
            models.CheckConstraint(
                condition=Q(motivo_ausencia="") | Q(motivo_ausencia__in=MotivoAusencia.values),
                name="%(class)s_motivo_ausencia_valido",
            ),
            models.CheckConstraint(
                condition=Q(ano__gte=2005) & Exact(Mod(F("ano"), 2), 1),
                name="%(class)s_ano_de_edicao",
            ),
            models.CheckConstraint(
                condition=Q(ideb__isnull=True) | Q(ideb__gte=0, ideb__lte=10),
                name="%(class)s_ideb_0_a_10",
            ),
            models.CheckConstraint(
                condition=Q(meta__isnull=True) | Q(meta__gte=0, meta__lte=10),
                name="%(class)s_meta_0_a_10",
            ),
            models.CheckConstraint(
                condition=Q(taxa_aprovacao__isnull=True) | Q(taxa_aprovacao__gte=0, taxa_aprovacao__lte=100),
                name="%(class)s_taxa_aprovacao_0_a_100",
            ),
            models.CheckConstraint(
                condition=Q(indicador_rendimento__isnull=True)
                | Q(indicador_rendimento__gte=0, indicador_rendimento__lte=1),
                name="%(class)s_rendimento_0_a_1",
            ),
            models.CheckConstraint(
                condition=Q(nota_media_padronizada__isnull=True)
                | Q(nota_media_padronizada__gte=0, nota_media_padronizada__lte=10),
                name="%(class)s_nota_media_0_a_10",
            ),
            models.CheckConstraint(
                condition=Q(nota_matematica__isnull=True) | Q(nota_matematica__gte=0),
                name="%(class)s_nota_matematica_positiva",
            ),
            models.CheckConstraint(
                condition=Q(nota_portugues__isnull=True) | Q(nota_portugues__gte=0),
                name="%(class)s_nota_portugues_positiva",
            ),
        ]


class IdebMunicipal(IndicadoresIdeb):
    """Resultado do IDEB de um município, em uma etapa, rede e edição."""

    municipio = models.ForeignKey(Municipio, on_delete=models.PROTECT, related_name="resultados_ideb")

    class Meta(IndicadoresIdeb.Meta):
        verbose_name = "IDEB municipal"
        verbose_name_plural = "IDEB municipal"
        ordering = ["municipio", "etapa", "rede", "ano"]
        constraints = [
            *IndicadoresIdeb.Meta.constraints,
            models.UniqueConstraint(
                fields=["municipio", "etapa", "rede", "ano"],
                name="idebmunicipal_unico_por_municipio_etapa_rede_ano",
            ),
            # O INEP não publica IDEB das redes privada e total por município.
            models.CheckConstraint(
                condition=~Q(rede__in=[Rede.PRIVADA, Rede.TOTAL]),
                name="idebmunicipal_sem_rede_privada_ou_total",
            ),
        ]
        indexes = [
            # Rankings e mapas: todos os municípios de uma edição/etapa/rede.
            models.Index(fields=["ano", "etapa", "rede"], name="idebmun_ano_etapa_rede_idx"),
        ]

    def __str__(self) -> str:
        return f"IDEB {self.etapa} {self.rede} {self.ano} – {self.municipio_id}"


class IdebOficial(IndicadoresIdeb):
    """
    Resultado oficial do IDEB do Brasil, de uma região ou de uma UF.

    Apenas a chave da abrangência correspondente é preenchida:
    Brasil (nenhuma), região (`regiao`) ou UF (`uf`).
    """

    abrangencia = models.CharField(max_length=6, choices=AbrangenciaIdeb.choices)
    regiao = models.ForeignKey(
        Regiao, on_delete=models.PROTECT, null=True, blank=True, related_name="resultados_ideb"
    )
    uf = models.ForeignKey(
        UF, on_delete=models.PROTECT, null=True, blank=True, related_name="resultados_ideb"
    )

    class Meta(IndicadoresIdeb.Meta):
        verbose_name = "IDEB oficial (Brasil, região, UF)"
        verbose_name_plural = "IDEB oficial (Brasil, regiões, UFs)"
        ordering = ["abrangencia", "regiao", "uf", "etapa", "rede", "ano"]
        constraints = [
            *IndicadoresIdeb.Meta.constraints,
            models.CheckConstraint(
                condition=Q(abrangencia__in=AbrangenciaIdeb.values),
                name="ideboficial_abrangencia_valida",
            ),
            models.CheckConstraint(
                condition=(
                    Q(abrangencia=AbrangenciaIdeb.BRASIL, regiao__isnull=True, uf__isnull=True)
                    | Q(abrangencia=AbrangenciaIdeb.REGIAO, regiao__isnull=False, uf__isnull=True)
                    | Q(abrangencia=AbrangenciaIdeb.UF, regiao__isnull=True, uf__isnull=False)
                ),
                name="ideboficial_abrangencia_coerente",
            ),
            # nulls_distinct=False: para o banco, dois NULL em regiao/uf contam
            # como iguais; sem isso, o Brasil poderia ser inserido duas vezes.
            models.UniqueConstraint(
                fields=["abrangencia", "regiao", "uf", "etapa", "rede", "ano"],
                nulls_distinct=False,
                name="ideboficial_unico_por_local_etapa_rede_ano",
            ),
        ]

    def __str__(self) -> str:
        local = self.uf_id or self.regiao_id or "Brasil"
        return f"IDEB {self.etapa} {self.rede} {self.ano} – {local}"


# ---------------------------------------------------------------------------
# Censo Escolar
# ---------------------------------------------------------------------------


class Escola(ModeloComDatas):
    """Escola de educação básica (cadastro). Os dados de cada ano ficam em CensoEscola."""

    codigo = models.PositiveIntegerField("código INEP", primary_key=True)
    nome = models.CharField(max_length=150)
    municipio = models.ForeignKey(Municipio, on_delete=models.PROTECT, related_name="escolas")

    class Meta:
        verbose_name = "escola"
        verbose_name_plural = "escolas"
        ordering = ["nome"]

    def __str__(self) -> str:
        return self.nome


class CensoEscola(ModeloComDatas):
    """
    Dados de uma escola em atividade em um ano do Censo Escolar.

    Matrículas, docentes e turmas podem ser nulos: escolas que só oferecem
    atividade complementar ou atendimento especializado não têm matrícula de
    escolarização (nulo é diferente de zero; ver docs/dados.md).
    """

    escola = models.ForeignKey(Escola, on_delete=models.CASCADE, related_name="censos")
    ano = models.PositiveSmallIntegerField()
    dependencia = models.PositiveSmallIntegerField(choices=Dependencia.choices)
    localizacao = models.PositiveSmallIntegerField(choices=Localizacao.choices)

    matriculas = models.PositiveIntegerField(
        "matrículas na educação básica (total oficial)", null=True, blank=True
    )
    matriculas_infantil = models.PositiveIntegerField(null=True, blank=True)
    matriculas_fundamental = models.PositiveIntegerField(null=True, blank=True)
    matriculas_medio = models.PositiveIntegerField(null=True, blank=True)
    matriculas_eja = models.PositiveIntegerField(null=True, blank=True)
    matriculas_profissional = models.PositiveIntegerField(null=True, blank=True)
    docentes = models.PositiveIntegerField(
        "docentes", null=True, blank=True, help_text="Contados uma vez por escola."
    )
    turmas = models.PositiveIntegerField(null=True, blank=True)

    tem_internet = models.BooleanField("acesso à internet")
    tem_internet_alunos = models.BooleanField("internet para uso dos alunos")
    tem_biblioteca = models.BooleanField("biblioteca ou sala de leitura")
    tem_laboratorio_informatica = models.BooleanField("laboratório de informática")
    tem_laboratorio_ciencias = models.BooleanField("laboratório de ciências")
    tem_quadra = models.BooleanField("quadra de esportes")
    tem_agua_potavel = models.BooleanField("água potável")
    tem_energia = models.BooleanField("energia elétrica")
    tem_esgoto = models.BooleanField("esgotamento sanitário")
    tem_acessibilidade = models.BooleanField("algum recurso de acessibilidade")
    tem_alimentacao = models.BooleanField("alimentação escolar")

    class Meta:
        verbose_name = "dados do Censo Escolar da escola"
        verbose_name_plural = "dados do Censo Escolar das escolas"
        ordering = ["escola", "ano"]
        constraints = [
            models.UniqueConstraint(fields=["escola", "ano"], name="censoescola_unico_por_escola_ano"),
            models.CheckConstraint(condition=Q(ano__gte=2007), name="censoescola_ano_valido"),
            models.CheckConstraint(
                condition=Q(dependencia__in=Dependencia.values), name="censoescola_dependencia_valida"
            ),
            models.CheckConstraint(
                condition=Q(localizacao__in=Localizacao.values), name="censoescola_localizacao_valida"
            ),
        ]
        indexes = [
            models.Index(fields=["ano", "dependencia"], name="censoescola_ano_dep_idx"),
        ]

    def __str__(self) -> str:
        return f"Censo {self.ano} – escola {self.escola_id}"


class ResumoCensoMunicipio(ModeloComDatas):
    """
    Totais do Censo Escolar por município, ano e rede (calculados pelo ETL).

    Contam apenas escolas em atividade com matrícula na educação básica
    (critério oficial do INEP). As linhas das redes PUBLICA e TOTAL são somas
    das demais e não devem ser somadas a elas.
    """

    municipio = models.ForeignKey(Municipio, on_delete=models.PROTECT, related_name="resumos_censo")
    ano = models.PositiveSmallIntegerField()
    rede = models.CharField(max_length=10, choices=Rede.choices)

    escolas = models.PositiveIntegerField()
    matriculas = models.PositiveIntegerField()
    matriculas_infantil = models.PositiveIntegerField()
    matriculas_fundamental = models.PositiveIntegerField()
    matriculas_medio = models.PositiveIntegerField()
    matriculas_eja = models.PositiveIntegerField()
    matriculas_profissional = models.PositiveIntegerField()
    docentes = models.PositiveIntegerField(
        help_text="Vínculos: um docente pode contar em mais de uma escola."
    )
    turmas = models.PositiveIntegerField()

    escolas_com_internet_alunos = models.PositiveIntegerField()
    escolas_com_biblioteca = models.PositiveIntegerField()
    escolas_com_laboratorio_informatica = models.PositiveIntegerField()
    escolas_com_laboratorio_ciencias = models.PositiveIntegerField()
    escolas_com_quadra = models.PositiveIntegerField()
    escolas_com_agua_potavel = models.PositiveIntegerField()
    escolas_com_esgoto = models.PositiveIntegerField()
    escolas_com_acessibilidade = models.PositiveIntegerField()

    objects = ResumoCensoQuerySet.as_manager()

    class Meta:
        verbose_name = "resumo do Censo Escolar por município"
        verbose_name_plural = "resumos do Censo Escolar por município"
        ordering = ["municipio", "ano", "rede"]
        constraints = [
            models.UniqueConstraint(
                fields=["municipio", "ano", "rede"], name="resumocenso_unico_por_municipio_ano_rede"
            ),
            models.CheckConstraint(condition=Q(ano__gte=2007), name="resumocenso_ano_valido"),
            models.CheckConstraint(condition=Q(rede__in=Rede.values), name="resumocenso_rede_valida"),
            # Só existe linha de resumo onde há ao menos uma escola.
            models.CheckConstraint(condition=Q(escolas__gte=1), name="resumocenso_ao_menos_uma_escola"),
            # Nenhuma contagem de escolas com um recurso pode passar do total de escolas.
            *[
                models.CheckConstraint(
                    condition=Q(**{f"{campo}__lte": F("escolas")}),
                    name=f"resumocenso_{campo}_ate_total",
                )
                for campo in (
                    "escolas_com_internet_alunos",
                    "escolas_com_biblioteca",
                    "escolas_com_laboratorio_informatica",
                    "escolas_com_laboratorio_ciencias",
                    "escolas_com_quadra",
                    "escolas_com_agua_potavel",
                    "escolas_com_esgoto",
                    "escolas_com_acessibilidade",
                )
            ],
        ]
        indexes = [
            models.Index(fields=["ano", "rede"], name="resumocenso_ano_rede_idx"),
        ]

    def __str__(self) -> str:
        return f"Censo {self.ano} {self.rede} – {self.municipio_id}"
