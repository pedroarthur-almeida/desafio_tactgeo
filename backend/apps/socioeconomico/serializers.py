from rest_framework import serializers

from .models import PibMunicipio, PopulacaoMunicipio


class PopulacaoSerializer(serializers.ModelSerializer):
    municipio = serializers.IntegerField(source="municipio_id", read_only=True)
    municipio_nome = serializers.CharField(source="municipio.nome", read_only=True)
    uf = serializers.CharField(source="municipio.uf.sigla", read_only=True)

    class Meta:
        model = PopulacaoMunicipio
        fields = ["municipio", "municipio_nome", "uf", "ano", "populacao", "fonte"]


class PibSerializer(serializers.ModelSerializer):
    municipio = serializers.IntegerField(source="municipio_id", read_only=True)
    municipio_nome = serializers.CharField(source="municipio.nome", read_only=True)
    uf = serializers.CharField(source="municipio.uf.sigla", read_only=True)
    populacao = serializers.IntegerField(read_only=True, allow_null=True)
    pib_per_capita = serializers.SerializerMethodField(
        help_text="R$ por habitante; nulo sem população no ano"
    )

    class Meta:
        model = PibMunicipio
        fields = ["municipio", "municipio_nome", "uf", "ano", "pib", "populacao", "pib_per_capita"]

    def get_pib_per_capita(self, obj) -> float | None:
        return round(obj.pib_per_capita, 2) if obj.pib_per_capita is not None else None
