from rest_framework import serializers

from .models import ExecucaoIngestao


class ExecucaoIngestaoSerializer(serializers.ModelSerializer):
    """
    Execução do ETL, para transparência sobre a origem e a atualidade dos dados.

    Não expõe a mensagem de erro completa (tem o rastro interno) nem os
    parâmetros (têm caminhos de arquivos do servidor); só as correções feitas
    na origem, que interessam a quem usa os dados.
    """

    fonte_descricao = serializers.CharField(source="get_fonte_display", read_only=True)
    situacao_descricao = serializers.CharField(source="get_situacao_display", read_only=True)
    duracao_segundos = serializers.SerializerMethodField()
    correcoes_na_origem = serializers.SerializerMethodField()

    class Meta:
        model = ExecucaoIngestao
        fields = [
            "id",
            "fonte",
            "fonte_descricao",
            "situacao",
            "situacao_descricao",
            "iniciada_em",
            "finalizada_em",
            "duracao_segundos",
            "linhas_lidas",
            "linhas_inseridas",
            "linhas_atualizadas",
            "linhas_removidas",
            "linhas_descartadas",
            "descartes_por_motivo",
            "correcoes_na_origem",
        ]

    def get_duracao_segundos(self, obj) -> float | None:
        return round(obj.duracao.total_seconds(), 1) if obj.duracao else None

    def get_correcoes_na_origem(self, obj) -> list[str]:
        return obj.parametros.get("correcoes_na_origem", [])


class StatusSerializer(serializers.Serializer):
    api = serializers.CharField()
    banco = serializers.CharField()
    ultima_atualizacao = serializers.DictField(
        child=serializers.DateTimeField(allow_null=True),
        help_text="Fonte -> fim da última carga com dados novos (nulo: a fonte ainda não foi carregada)",
    )
    em_andamento = serializers.ListField(
        child=serializers.CharField(),
        help_text="Fontes com carga em curso, iniciada nas últimas 3 horas",
    )
