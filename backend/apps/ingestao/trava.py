"""
Uma carga de cada vez. A carga automática (agendador) e uma rodada à mão do comando
`ingerir` poderiam escrever nas mesmas tabelas ao mesmo tempo; a trava fica no próprio
PostgreSQL (advisory lock de sessão), sem arquivo nem serviço a mais. Se o processo
morrer, a conexão fecha e o banco solta a trava sozinho.
"""

from collections.abc import Iterator
from contextlib import contextmanager

from django.db import connection

# Número arbitrário e fixo que identifica a trava da ingestão no banco.
CHAVE_DA_TRAVA = 7_310_542


class CargaEmAndamento(Exception):
    """Outra carga já está rodando."""


@contextmanager
def uma_carga_por_vez() -> Iterator[None]:
    with connection.cursor() as cursor:
        cursor.execute("SELECT pg_try_advisory_lock(%s)", [CHAVE_DA_TRAVA])
        if not cursor.fetchone()[0]:
            raise CargaEmAndamento(
                "Já há uma carga dos dados em andamento (iniciada pelo agendador ou por outro terminal). "
                "Acompanhe com: docker compose logs -f agendador"
            )
    try:
        yield
    finally:
        with connection.cursor() as cursor:
            cursor.execute("SELECT pg_advisory_unlock(%s)", [CHAVE_DA_TRAVA])
