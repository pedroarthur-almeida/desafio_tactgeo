from django.core.exceptions import ObjectDoesNotExist
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.exceptions import NotFound
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.educacao.choices import Etapa, Rede
from apps.educacao.selectors import edicao_mais_recente_do_ideb

from .selectors import (
    cobertura,
    desigualdade,
    evolucao_matriculas,
    ficha_municipio,
    resumo,
    tabela_municipios,
    trajetoria_entre_etapas,
)


class ParametrosResumo(serializers.Serializer):
    uf = serializers.RegexField(r"^[A-Za-z]{2}$", required=False, help_text="Sigla da UF")
    municipio = serializers.IntegerField(required=False, help_text="Código IBGE do município")
    ano = serializers.IntegerField(
        required=False,
        min_value=2005,
        max_value=2100,
        help_text="Edição do IDEB: Censo, população e PIB desse ano ou do mais recente antes dele (padrão: os mais recentes)",
    )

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
    municipio = serializers.IntegerField(required=False, help_text="Código IBGE: só a linha desse município")
    detalhes = serializers.BooleanField(
        default=True,
        help_text="false: sem os campos pares e percentual_escolas_com, para visões de conjunto",
    )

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
            "matrículas, % de escolas com cada recurso, nota e aprovação (componentes do IDEB), alunos em "
            "escolas sem internet, variação das matrículas do ensino regular, municípios parecidos com IDEB "
            "maior e o IDEB **esperado** pela riqueza do município: comparado a todo o país (reta IDEB × "
            "ln(PIB per capita)) e a municípios de mesma riqueza na mesma UF. Associação estatística, não causa."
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


class ParametrosDesigualdade(serializers.Serializer):
    etapa = serializers.ChoiceField(choices=Etapa.choices, default=Etapa.ANOS_INICIAIS)
    rede = serializers.ChoiceField(
        choices=[Rede.PUBLICA, Rede.MUNICIPAL, Rede.ESTADUAL, Rede.FEDERAL], default=Rede.PUBLICA
    )
    uf = serializers.RegexField(r"^[A-Za-z]{2}$", required=False, help_text="Sigla da UF (vazio = Brasil)")


class DesigualdadeView(APIView):
    @extend_schema(
        operation_id="indicadores_desigualdade",
        summary="Desigualdade do IDEB entre municípios, por edição",
        description=(
            "Em cada edição do IDEB: 10º percentil, mediana, 90º percentil e a amplitude entre os 10% "
            "melhores e os 10% piores municípios, para o recorte e para o Brasil. Com `uf`, inclui a série "
            "de cada município da UF."
        ),
        parameters=[ParametrosDesigualdade],
        responses={200: OpenApiTypes.OBJECT},
    )
    def get(self, request):
        parametros = ParametrosDesigualdade(data=request.query_params)
        parametros.is_valid(raise_exception=True)
        try:
            return Response(desigualdade(**parametros.validated_data))
        except ObjectDoesNotExist as erro:
            raise NotFound("UF não encontrada.") from erro


class ParametrosTrajetoria(serializers.Serializer):
    rede = serializers.ChoiceField(
        choices=[Rede.PUBLICA, Rede.MUNICIPAL, Rede.ESTADUAL, Rede.FEDERAL], default=Rede.PUBLICA
    )
    uf = serializers.RegexField(r"^[A-Za-z]{2}$", required=False, help_text="Sigla da UF (vazio = Brasil)")


class TrajetoriaView(APIView):
    @extend_schema(
        operation_id="indicadores_trajetoria_entre_etapas",
        summary="Posição do município nos anos iniciais e nos anos finais, por edição",
        description=(
            "Em cada edição, a posição percentual (0 a 100) do município entre todos do país nos anos "
            "iniciais e nos anos finais, e a diferença. `recorrente` marca quem perdeu 20 posições ou mais "
            "em pelo menos 3 das 4 edições mais recentes."
        ),
        parameters=[ParametrosTrajetoria],
        responses={200: OpenApiTypes.OBJECT},
    )
    def get(self, request):
        parametros = ParametrosTrajetoria(data=request.query_params)
        parametros.is_valid(raise_exception=True)
        try:
            return Response(trajetoria_entre_etapas(**parametros.validated_data))
        except ObjectDoesNotExist as erro:
            raise NotFound("UF não encontrada.") from erro


class ParametrosMatriculas(serializers.Serializer):
    uf = serializers.RegexField(r"^[A-Za-z]{2}$", required=False, help_text="Sigla da UF (vazio = Brasil)")
    ano = serializers.IntegerField(
        required=False,
        min_value=2000,
        max_value=2100,
        help_text="Último ano da série (padrão: Censo mais recente)",
    )


class MatriculasView(APIView):
    @extend_schema(
        operation_id="indicadores_matriculas",
        summary="Evolução das matrículas por etapa, por rede e por porte do município",
        description=(
            "Série do Censo Escolar de 2022 (primeiro ano com aulas presenciais) até `ano`: matrículas por etapa (todas as "
            "redes), ensino regular (infantil, fundamental e médio) da rede pública e da privada no recorte e "
            "no Brasil, escolas e docentes. `portes` compara o primeiro e o último ano por porte do município "
            "(população do Censo Demográfico). Com `uf`, inclui a variação da rede pública em cada município."
        ),
        parameters=[ParametrosMatriculas],
        responses={200: OpenApiTypes.OBJECT},
    )
    def get(self, request):
        parametros = ParametrosMatriculas(data=request.query_params)
        parametros.is_valid(raise_exception=True)
        try:
            return Response(evolucao_matriculas(**parametros.validated_data))
        except ObjectDoesNotExist as erro:
            raise NotFound("UF ou ano sem dados do Censo Escolar.") from erro


class ParametrosCobertura(serializers.Serializer):
    ano = serializers.IntegerField(
        required=False, min_value=2005, max_value=2100, help_text="Edição do IDEB (padrão: a mais recente)"
    )
    uf = serializers.RegexField(r"^[A-Za-z]{2}$", required=False, help_text="Sigla da UF (vazio = Brasil)")


class CoberturaView(APIView):
    @extend_schema(
        operation_id="indicadores_cobertura",
        summary="Municípios com IDEB em cada etapa e rede do recorte",
        description=(
            "Quantos municípios do recorte têm IDEB publicado em cada combinação de etapa e rede na edição, "
            "e o total de municípios. Cada rede oferece etapas diferentes conforme o estado."
        ),
        parameters=[ParametrosCobertura],
        responses={200: OpenApiTypes.OBJECT},
    )
    def get(self, request):
        parametros = ParametrosCobertura(data=request.query_params)
        parametros.is_valid(raise_exception=True)
        dados = dict(parametros.validated_data)
        dados.setdefault("ano", edicao_mais_recente_do_ideb())
        try:
            return Response(cobertura(**dados))
        except ObjectDoesNotExist as erro:
            raise NotFound("UF não encontrada.") from erro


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
