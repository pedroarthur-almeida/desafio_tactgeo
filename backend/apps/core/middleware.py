"""Middlewares próprios do projeto."""

from django.utils.cache import patch_cache_control


class RevalidarApiMiddleware:
    """
    Respostas da API podem ficar no cache do navegador, mas são revalidadas a cada uso
    (`Cache-Control: no-cache`). Com o ETag do ConditionalGetMiddleware, uma recarga sem
    mudança nos dados recebe 304, sem corpo; depois de uma carga do ETL, o conteúdo muda,
    o ETag também, e o navegador baixa a versão nova.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        resposta = self.get_response(request)
        if (
            request.path.startswith("/api/")
            and request.method in ("GET", "HEAD")
            and resposta.status_code == 200
        ):
            patch_cache_control(resposta, no_cache=True)
        return resposta
