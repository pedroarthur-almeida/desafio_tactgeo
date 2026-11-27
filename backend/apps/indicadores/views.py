from django.core.exceptions import ObjectDoesNotExist
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.exceptions import NotFound
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.educacao.choices import Etapa, Rede
from apps.educacao.selectors import edicao_mais_recente_do_ideb

from .selectors import ficha_municipio, resumo, tabela_municipios


class ParametrosResumo(serializers.Serializer):
    uf = serializers.RegexField(r"^[A-Za-z]{2}$", required=False, help_text="Sigla da UF")
    municipio = serializers.IntegerField(required=False, help_text="Código IBGE do município")

    def validate(self, dados):
        if dados.get("uf") and dados.get("municipio"):
            raise serializers.ValidationError("Informe uf ou municipio, não os dois.")
        return dados


class ResumoView(APIView):
    @extend_schema(
        operation_id="indicadores_resumo",
        summary="Números principais (cartões do dashboard) do Brasil, de uma UF ou de um município",
        description=(
            "IDEB mais recente por etapa (rede pública) com a variação e a meta de 2021; matrículas e "
            "escolas do último Censo; % de escolas públicas com internet para os alunos por ano; "
            "população e PIB per capita. Sem parâmetros = Brasil. Para Brasil e UF, o IDEB é o oficial."
        ),
        parameters=[ParametrosResumo],
        responses={200: OpenApiTypes.OBJECT},
    )
    def get(self, request):
        parametros = ParametrosResumo(data=request.query_params)
        parametros.is_valid(raise_exception=True)
        try:
            return Response(resumo(**parametros.validated_data))
        except ObjectDoesNotExist as erro:
            raise NotFound("UF ou município não encontrado.") from erro


class ParametrosTabela(serializers.Serializer):
    ano = serializers.IntegerField(
        required=False, min_value=2005, help_text="Edição do IDEB (padrão: a mais recente)"
    )
    etapa = serializers.ChoiceField(choices=Etapa.choices, default=Etapa.ANOS_INICIAIS)
    rede = serializers.ChoiceField(
        choices=[Rede.PUBLICA, Rede.MUNICIPAL, Rede.ESTADUAL, Rede.FEDERAL], default=Rede.PUBLICA
    )
    uf = serializers.RegexField(r"^[A-Za-z]{2}$", required=False, help_text="Sigla da UF (vazio = Brasil)")

    def validate_ano(self, ano):
        if ano % 2 == 0:
            raise serializers.ValidationError("O IDEB é publicado em anos ímpares (2005, 2007, ..., 2025).")
        return ano


class TabelaMunicipiosView(APIView):
    @extend_schema(
        operation_id="indicadores_tabela_municipios",
        summary="Tabela analítica por município (base dos insights do dashboard)",
        description=(
            "Uma linha por município com IDEB, variação desde a edição anterior, marcação de variação "
            "atípica, IDEB e meta de 2021, IDEB das três etapas, população, PIB per capita, escolas, "
            "matrículas, % de escolas com cada recurso e o IDEB **esperado** pela riqueza do município "
            "(reta ajustada sobre todos os municípios do país: IDEB × ln(PIB per capita)), com a diferença "
            "observado − esperado. Associação estatística, não causa."
        ),
        parameters=[ParametrosTabela],
        responses={200: OpenApiTypes.OBJECT},
    )
    def get(self, request):
        parametros = ParametrosTabela(data=request.query_params)
        parametros.is_valid(raise_exception=True)
        dados = parametros.validated_data
        dados.setdefault("ano", edicao_mais_recente_do_ideb())
        if dados["ano"] is None:
            raise NotFound("Ainda não há dados do IDEB carregados.")
        return Response(tabela_municipios(**dados))


class FichaMunicipioView(APIView):
    @extend_schema(
        operation_id="indicadores_ficha_municipio",
        summary="Ficha completa de um município",
        description="Resumo, séries históricas (IDEB, Censo, população, PIB) e comparação com a UF e o Brasil.",
        responses={200: OpenApiTypes.OBJECT},
    )
    def get(self, request, codigo: int):
        try:
            return Response(ficha_municipio(codigo))
        except ObjectDoesNotExist as erro:
            raise NotFound("Município não encontrado.") from erro
