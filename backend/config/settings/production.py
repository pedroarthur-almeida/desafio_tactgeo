"""
Produção (e containers). Padrão do wsgi/asgi.

Os valores padrão são os mais seguros. Podem ser relaxados por variável de
ambiente apenas onde não há HTTPS (por exemplo, para rodar os containers
localmente). Ver docs/decisoes/007-seguranca.md.
"""

from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F403
from .base import env

DEBUG = False

# Obrigatório em produção: os domínios atendidos precisam ser informados.
# (default=None ignora o padrão "localhost" definido em base.py.)
ALLOWED_HOSTS = env.list("DJANGO_ALLOWED_HOSTS", default=None)
if not ALLOWED_HOSTS:
    raise ImproperlyConfigured("Defina DJANGO_ALLOWED_HOSTS para rodar em produção.")

# HTTPS
# A aplicação roda atrás de um proxy reverso (que termina o HTTPS); este
# cabeçalho indica ao Django que a requisição original era segura.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = env.bool("DJANGO_SECURE_SSL_REDIRECT", default=True)
SESSION_COOKIE_SECURE = env.bool("DJANGO_SECURE_COOKIES", default=True)
CSRF_COOKIE_SECURE = env.bool("DJANGO_SECURE_COOKIES", default=True)

# HSTS: o navegador passa a usar só HTTPS com o domínio pelo tempo indicado.
# Ativar apenas quando o domínio inteiro estiver em HTTPS (por isso é
# configurável; 0 desliga).
SECURE_HSTS_SECONDS = env.int("DJANGO_SECURE_HSTS_SECONDS", default=31_536_000)
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True

# Origens confiáveis para requisições com CSRF (o admin, por exemplo).
CSRF_TRUSTED_ORIGINS = env.list("DJANGO_CSRF_TRUSTED_ORIGINS", default=[])

# E-mail: a aplicação não envia e-mails, mas o Django exige um backend de
# produção (o "dummy" da base é marcado como só para desenvolvimento).
# O SMTP padrão não é acionado por nenhuma funcionalidade.
MAILERS = {
    "default": {
        "BACKEND": "django.core.mail.backends.smtp.EmailBackend",
    },
}
