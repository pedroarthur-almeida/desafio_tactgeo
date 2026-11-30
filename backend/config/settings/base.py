"""
Configurações comuns a todos os ambientes.

Tudo o que é sensível ou muda entre ambientes vem de variáveis de ambiente
(arquivo .env na raiz do repositório, em desenvolvimento).
Ver docs/decisoes/003-configuracao-por-variaveis-de-ambiente.md e
docs/decisoes/007-seguranca.md.
"""

from pathlib import Path

import environ
from django.utils.csp import CSP

# backend/
BASE_DIR = Path(__file__).resolve().parent.parent.parent
# raiz do repositório (onde ficam o .env e o docker-compose.yml)
ROOT_DIR = BASE_DIR.parent

env = environ.Env(
    DJANGO_ALLOWED_HOSTS=(list, ["localhost", "127.0.0.1"]),
    POSTGRES_HOST=(str, "localhost"),
    POSTGRES_PORT=(int, 5432),
)

# Lê o .env da raiz, se existir. Variáveis já definidas no ambiente
# (ex.: dentro de um container ou no CI) têm prioridade sobre o arquivo.
environ.Env.read_env(ROOT_DIR / ".env")


# ---------------------------------------------------------------------------
# Segurança
# ---------------------------------------------------------------------------
# Sem valor padrão de propósito: se a chave não estiver definida, o projeto
# não sobe, em vez de rodar com uma chave conhecida.
SECRET_KEY = env("DJANGO_SECRET_KEY")

# Desligado por padrão; só development.py o liga.
DEBUG = False

ALLOWED_HOSTS = env("DJANGO_ALLOWED_HOSTS")

# Cabeçalhos de segurança (alguns já são o padrão do Django; ficam explícitos
# para documentar a intenção).
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "same-origin"
SECURE_CROSS_ORIGIN_OPENER_POLICY = "same-origin"
X_FRAME_OPTIONS = "DENY"
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_SAMESITE = "Lax"

# Content Security Policy (suporte nativo do Django 6): o navegador só carrega
# recursos servidos pelo próprio backend. O backend serve JSON, o admin e a
# documentação da API; o dashboard é uma aplicação separada.
SECURE_CSP = {
    "default-src": [CSP.SELF],
    "img-src": [CSP.SELF, "data:"],
    "object-src": [CSP.NONE],
    "base-uri": [CSP.SELF],
    "frame-ancestors": [CSP.NONE],
}


# ---------------------------------------------------------------------------
# Aplicações
# ---------------------------------------------------------------------------
DJANGO_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
]

THIRD_PARTY_APPS = [
    "rest_framework",
    "django_filters",
    "corsheaders",
    "drf_spectacular",
    "drf_spectacular_sidecar",
]

# Um app por domínio. Ver docs/decisoes/006-arquitetura-do-backend.md.
LOCAL_APPS = [
    "apps.core",
    "apps.territorios",
    "apps.educacao",
    "apps.socioeconomico",
    "apps.ingestao",
    "apps.indicadores",
]

INSTALLED_APPS = DJANGO_APPS + THIRD_PARTY_APPS + LOCAL_APPS

MIDDLEWARE = [
    # Compressão primeiro: atua por último na resposta, depois de todos os outros.
    # A API é pública e somente leitura, sem segredos nas respostas (ver ADR 014).
    "django.middleware.gzip.GZipMiddleware",
    # ETag e 304 quando o conteúdo não mudou; a API pede revalidação a cada uso.
    "django.middleware.http.ConditionalGetMiddleware",
    "apps.core.middleware.RevalidarApiMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.csp.ContentSecurityPolicyMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    # CORS antes do CommonMiddleware, como pede a biblioteca.
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
                "django.template.context_processors.csp",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"


# ---------------------------------------------------------------------------
# Banco de dados: somente PostgreSQL (ver docs/decisoes/002-postgresql-com-docker.md)
# ---------------------------------------------------------------------------
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": env("POSTGRES_DB"),
        "USER": env("POSTGRES_USER"),
        "PASSWORD": env("POSTGRES_PASSWORD"),
        "HOST": env("POSTGRES_HOST"),
        "PORT": env("POSTGRES_PORT"),
        # Reaproveita conexões entre requisições em vez de abrir uma nova a
        # cada uma; a verificação descarta conexões que caíram.
        "CONN_MAX_AGE": 60,
        "CONN_HEALTH_CHECKS": True,
    }
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"


# ---------------------------------------------------------------------------
# Usuários: modelo próprio desde o início (recomendação da documentação do
# Django). Usado apenas pelo admin; a API é pública e somente de leitura.
# ---------------------------------------------------------------------------
AUTH_USER_MODEL = "core.Usuario"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 12},
    },
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]


# ---------------------------------------------------------------------------
# Dados: pasta dos arquivos baixados das fontes (usada pelo ETL).
# Vazio = pasta data/ do repositório.
# ---------------------------------------------------------------------------
DATA_DIR = Path(env("DATA_DIR", default="") or ROOT_DIR / "data").expanduser().resolve()


# ---------------------------------------------------------------------------
# API REST (Django REST Framework). Ver docs/api.md e docs/decisoes/011-api.md.
# ---------------------------------------------------------------------------
REST_FRAMEWORK = {
    # API pública e somente leitura: os endpoints só aceitam GET (ver
    # docs/decisoes/007-seguranca.md). Sem autenticação nem sessão.
    "DEFAULT_AUTHENTICATION_CLASSES": [],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.AllowAny"],
    "UNAUTHENTICATED_USER": None,
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": ["rest_framework.parsers.JSONParser"],
    "DEFAULT_FILTER_BACKENDS": [
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.OrderingFilter",
    ],
    "DEFAULT_PAGINATION_CLASS": "apps.core.api.Paginacao",
    "EXCEPTION_HANDLER": "apps.core.api.tratar_erro",
    # Limite de requisições por IP, contra abuso.
    "DEFAULT_THROTTLE_CLASSES": ["rest_framework.throttling.AnonRateThrottle"],
    "DEFAULT_THROTTLE_RATES": {"anon": env("API_LIMITE_REQUISICOES", default="300/minute")},
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "ORDERING_PARAM": "ordenar",
    # Decimais como número no JSON (5.8), e não como texto ("5.8").
    "COERCE_DECIMAL_TO_STRING": False,
}

SPECTACULAR_SETTINGS = {
    "TITLE": "API – Plataforma de Indicadores Educacionais e Demográficos",
    "DESCRIPTION": (
        "Dados do INEP (IDEB, Censo Escolar) e do IBGE (municípios, população, PIB), "
        "tratados e relacionados por município. API pública e somente leitura."
    ),
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    # Arquivos do Swagger servidos pelo próprio backend (sem CDN externo),
    # compatível com a Content Security Policy.
    "SWAGGER_UI_DIST": "SIDECAR",
    "SWAGGER_UI_FAVICON_HREF": "SIDECAR",
    "REDOC_DIST": "SIDECAR",
    "COMPONENT_SPLIT_REQUEST": True,
}

# CORS: só o dashboard pode chamar a API a partir do navegador.
CORS_ALLOWED_ORIGINS = env.list("CORS_ALLOWED_ORIGINS", default=["http://localhost:5173"])
CORS_ALLOW_METHODS = ["GET", "OPTIONS"]

# Cache das respostas pesadas (agregados, mapa). Os dados só mudam quando o
# ETL roda: a chave leva a versão dos dados (apps/ingestao/versao.py), e o
# comando ingerir limpa o cache ao fim de cada fonte. O cache fica numa
# tabela do próprio PostgreSQL: é compartilhado entre os processos (servidor e
# comando de ingestão), sem exigir outro serviço. Tabela criada com
# "python manage.py createcachetable".
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.db.DatabaseCache",
        "LOCATION": "cache_api",
        "TIMEOUT": 60 * 60 * 24,
    }
}


# ---------------------------------------------------------------------------
# Internacionalização
# ---------------------------------------------------------------------------
LANGUAGE_CODE = "pt-br"
TIME_ZONE = "America/Recife"
USE_I18N = True
USE_TZ = True


# ---------------------------------------------------------------------------
# Arquivos estáticos
# ---------------------------------------------------------------------------
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"


# ---------------------------------------------------------------------------
# E-mail: a aplicação não envia e-mails. O backend "dummy" descarta qualquer
# tentativa de envio (production.py troca por SMTP, exigido pelo Django).
# ---------------------------------------------------------------------------
MAILERS = {
    "default": {
        "BACKEND": "django.core.mail.backends.dummy.EmailBackend",
    },
}


# ---------------------------------------------------------------------------
# Logs
# - Console: tudo, com nível configurável (DJANGO_LOG_LEVEL).
# - Arquivo da ingestão: o ETL (apps.ingestao) também grava em
#   <LOG_DIR>/ingestao.log, com rotação (5 arquivos de até 5 MB). Junto com a
#   tabela ExecucaoIngestao, é o registro do processo de ingestão.
# - Eventos de segurança do Django (django.security) ficam sempre visíveis.
# ---------------------------------------------------------------------------
LOG_DIR = Path(env("LOG_DIR", default="") or ROOT_DIR / "logs").expanduser().resolve()
LOG_DIR.mkdir(parents=True, exist_ok=True)

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "padrao": {
            "format": "{asctime} [{levelname}] {name}: {message}",
            "style": "{",
        },
    },
    "handlers": {
        "console": {"class": "logging.StreamHandler", "formatter": "padrao"},
        "arquivo_ingestao": {
            "class": "logging.handlers.RotatingFileHandler",
            "filename": LOG_DIR / "ingestao.log",
            "maxBytes": 5 * 1024 * 1024,
            "backupCount": 5,
            "encoding": "utf-8",
            "formatter": "padrao",
        },
    },
    "root": {"handlers": ["console"], "level": env("DJANGO_LOG_LEVEL", default="INFO")},
    "loggers": {
        "django.security": {"handlers": ["console"], "level": "WARNING", "propagate": False},
        "apps.ingestao": {
            "handlers": ["console", "arquivo_ingestao"],
            "level": "INFO",
            "propagate": False,
        },
    },
}
