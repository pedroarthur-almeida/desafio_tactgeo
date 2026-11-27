from rest_framework import serializers

from .models import UF, Municipio, Regiao


class RegiaoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Regiao
        fields = ["codigo", "sigla", "nome"]


class UFSerializer(serializers.ModelSerializer):
    regiao = RegiaoSerializer(read_only=True)

    class Meta:
        model = UF
        fields = ["codigo", "sigla", "nome", "regiao"]


class MunicipioSerializer(serializers.ModelSerializer):
    uf = serializers.CharField(source="uf.sigla", read_only=True)
    regiao = serializers.CharField(source="uf.regiao.sigla", read_only=True)

    class Meta:
        model = Municipio
        fields = ["codigo", "nome", "uf", "regiao"]
