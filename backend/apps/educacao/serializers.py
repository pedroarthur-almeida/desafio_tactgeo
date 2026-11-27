from rest_framework import serializers

from .models import CensoEscola, Escola, IdebMunicipal, IdebOficial, ResumoCensoMunicipio

CAMPOS_IDEB = [
    "etapa",
    "rede",
    "ano",
    "ideb",
    "meta",
    "taxa_aprovacao",
    "indicador_rendimento",
    "nota_matematica",
    "nota_portugues",
    "nota_media_padronizada",
    "motivo_ausencia",
    "motivo_ausencia_descricao",
    "nota_de_avaliacao_estadual",
]


class _IdebBase(serializers.ModelSerializer):
    motivo_ausencia_descricao = serializers.CharField(source="get_motivo_ausencia_display", read_only=True)


class IdebMunicipalSerializer(_IdebBase):
    municipio = serializers.IntegerField(source="municipio_id", read_only=True)
    municipio_nome = serializers.CharField(source="municipio.nome", read_only=True)
    uf = serializers.CharField(source="municipio.uf.sigla", read_only=True)

    class Meta:
        model = IdebMunicipal
        fields = ["municipio", "municipio_nome", "uf", *CAMPOS_IDEB]


class IdebOficialSerializer(_IdebBase):
    regiao = serializers.CharField(source="regiao.sigla", read_only=True, allow_null=True, default=None)
    uf = serializers.CharField(source="uf.sigla", read_only=True, allow_null=True, default=None)

    class Meta:
        model = IdebOficial
        fields = ["abrangencia", "regiao", "uf", *CAMPOS_IDEB]


class RankingIdebSerializer(serializers.Serializer):
    posicao = serializers.IntegerField()
    municipio = serializers.IntegerField()
    municipio_nome = serializers.CharField()
    uf = serializers.CharField()
    ideb = serializers.FloatField()
    ideb_anterior = serializers.FloatField(
        allow_null=True, help_text="IDEB da edição anterior (2 anos antes)"
    )
    variacao = serializers.FloatField(allow_null=True)


class ResumoCensoSerializer(serializers.ModelSerializer):
    municipio = serializers.IntegerField(source="municipio_id", read_only=True)
    municipio_nome = serializers.CharField(source="municipio.nome", read_only=True)
    uf = serializers.CharField(source="municipio.uf.sigla", read_only=True)

    class Meta:
        model = ResumoCensoMunicipio
        exclude = ["id", "criado_em", "atualizado_em"]


class TotaisCensoSerializer(serializers.Serializer):
    ano = serializers.IntegerField()
    escolas = serializers.IntegerField()
    matriculas = serializers.IntegerField()
    matriculas_infantil = serializers.IntegerField()
    matriculas_fundamental = serializers.IntegerField()
    matriculas_medio = serializers.IntegerField()
    matriculas_eja = serializers.IntegerField()
    matriculas_profissional = serializers.IntegerField()
    docentes = serializers.IntegerField(
        help_text="Vínculos docentes (um docente pode contar em mais de uma escola)"
    )
    turmas = serializers.IntegerField()
    alunos_por_turma = serializers.FloatField(allow_null=True)
    percentual_escolas_com = serializers.DictField(
        child=serializers.FloatField(), help_text="Recurso -> % das escolas que o têm"
    )


class CensoEscolaSerializer(serializers.ModelSerializer):
    dependencia_descricao = serializers.CharField(source="get_dependencia_display", read_only=True)
    localizacao_descricao = serializers.CharField(source="get_localizacao_display", read_only=True)

    class Meta:
        model = CensoEscola
        exclude = ["id", "escola", "criado_em", "atualizado_em"]


class EscolaSerializer(serializers.ModelSerializer):
    municipio_nome = serializers.CharField(source="municipio.nome", read_only=True)
    uf = serializers.CharField(source="municipio.uf.sigla", read_only=True)

    class Meta:
        model = Escola
        fields = ["codigo", "nome", "municipio", "municipio_nome", "uf"]


class EscolaDetalheSerializer(EscolaSerializer):
    censos = CensoEscolaSerializer(many=True, read_only=True)

    class Meta(EscolaSerializer.Meta):
        fields = [*EscolaSerializer.Meta.fields, "censos"]
