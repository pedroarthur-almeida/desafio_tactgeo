"""
Peças comuns da API: paginação e formato padronizado de erro.

Todo erro da API tem o mesmo formato, para que o dashboard (e qualquer outro
cliente) trate falhas de um jeito só:

    {
      "erro": {
        "status": 400,
        "codigo": "parametros_invalidos",
        "mensagem": "Um ou mais parâmetros da requisição são inválidos.",
        "detalhes": {"ano": ["Informe um número válido."]}
      }
    }

Erros inesperados (500) nunca expõem detalhes internos: o rastro fica só no log.
"""

import logging

from django.http import Http404, JsonResponse
from rest_framework import exceptions, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


class Paginacao(PageNumberPagination):
    """Paginação por número de página: ?pagina=2&por_pagina=100 (máximo 500)."""

    page_size = 50
    page_query_param = "pagina"
    page_size_query_param = "por_pagina"
    max_page_size = 500

    def get_paginated_response(self, data):
        return Response(
            {
                "total": self.page.paginator.count,
                "pagina": self.page.number,
                "paginas": self.page.paginator.num_pages,
                "proxima": self.get_next_link(),
                "anterior": self.get_previous_link(),
                "resultados": data,
            }
        )

    def get_paginated_response_schema(self, schema):
        return {
            "type": "object",
            "required": ["total", "pagina", "paginas", "resultados"],
            "properties": {
                "total": {"type": "integer", "example": 185},
                "pagina": {"type": "integer", "example": 1},
                "paginas": {"type": "integer", "example": 4},
                "proxima": {"type": "string", "nullable": True, "format": "uri"},
                "anterior": {"type": "string", "nullable": True, "format": "uri"},
                "resultados": schema,
            },
        }


# Código e mensagem de cada tipo de erro.
ERROS = {
    exceptions.ValidationError: (
        "parametros_invalidos",
        "Um ou mais parâmetros da requisição são inválidos.",
    ),
    exceptions.ParseError: ("requisicao_invalida", "A requisição não pôde ser interpretada."),
    exceptions.NotFound: ("nao_encontrado", "Recurso não encontrado."),
    exceptions.MethodNotAllowed: ("metodo_nao_permitido", "A API é somente leitura: use GET."),
    exceptions.NotAcceptable: ("formato_nao_suportado", "A API responde apenas em JSON."),
    exceptions.Throttled: ("limite_de_requisicoes", "Muitas requisições. Aguarde e tente de novo."),
}


def corpo_de_erro(status_http: int, codigo: str, mensagem: str, detalhes=None) -> dict:
    erro = {"status": status_http, "codigo": codigo, "mensagem": mensagem}
    if detalhes:
        erro["detalhes"] = detalhes
    return {"erro": erro}


def tratar_erro(exc, context):
    """EXCEPTION_HANDLER do DRF: converte qualquer erro para o formato padrão."""
    if isinstance(exc, Http404):
        exc = exceptions.NotFound()

    resposta = exception_handler(exc, context)
    if resposta is None:
        # Erro inesperado: registra o rastro e responde sem detalhes internos.
        logger.exception("Erro inesperado na API: %s", context.get("request"))
        return Response(
            corpo_de_erro(500, "erro_interno", "Erro interno. A falha foi registrada."),
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    codigo, mensagem = next(
        (valores for tipo, valores in ERROS.items() if isinstance(exc, tipo)),
        ("erro", str(getattr(exc, "detail", "Erro na requisição."))),
    )
    detalhes = exc.detail if isinstance(exc, exceptions.ValidationError) else None
    if isinstance(exc, exceptions.Throttled) and exc.wait:
        detalhes = {"aguarde_segundos": round(exc.wait)}
    resposta.data = corpo_de_erro(resposta.status_code, codigo, mensagem, detalhes)
    return resposta


def rota_nao_encontrada(request, exception=None):
    """
    handler404 do projeto: endereços inexistentes em /api/ também respondem no
    formato padrão (JSON); o restante segue a página padrão do Django.
    """
    if request.path.startswith("/api/"):
        return JsonResponse(
            corpo_de_erro(404, "rota_nao_encontrada", "Endereço não existe nesta API. Veja /api/docs/."),
            status=404,
        )
    from django.views.defaults import page_not_found

    return page_not_found(request, exception)
