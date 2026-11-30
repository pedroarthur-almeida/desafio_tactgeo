"""
Agendador da atualização dos dados: roda o `ingerir` uma vez por mês, no dia e na
hora configurados, e fica esperando a próxima execução.

Exemplos (a partir de backend/):

    python manage.py agendar_ingestao                    # dia 1, às 3h (padrão)
    python manage.py agendar_ingestao --dia 15 --hora 2
    python manage.py agendar_ingestao --agora            # roda uma vez já e continua agendado
    python manage.py agendar_ingestao --carga-inicial    # carrega o que falta ao iniciar

No Docker, é o serviço `agendador` (docker-compose.yml), com --carga-inicial: o
primeiro `docker compose up` já carrega os dados, sem comando à parte (desligável com
CARGA_AUTOMATICA=0 no .env). A atualização mensal baixa de novo os
arquivos do INEP (`--atualizar-arquivos`); o ETL compara o hash da origem e pula
as fontes que não mudaram, então uma execução sem novidades não altera o banco.
"""

import logging
import subprocess
import sys
import time
from datetime import datetime, timedelta

from django.conf import settings
from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.ingestao.models import ExecucaoIngestao, Fonte, SituacaoExecucao

logger = logging.getLogger("apps.ingestao")


def rodar_ingerir(*argumentos: str) -> None:
    """
    Roda o `ingerir` num processo à parte. O Censo Escolar chega a 1,3 GB de memória
    no pico, e o Python não devolve ao sistema toda a memória que o pandas usou: no
    mesmo processo, o agendador ficaria com ela o mês inteiro, parado. Num processo
    separado, ela volta ao sistema quando a carga termina. A saída vai para o log do
    container; um código de saída diferente de zero vira exceção.
    """
    comando = [sys.executable, "manage.py", "ingerir", *argumentos]
    # Argumentos fixos do próprio agendador, sem entrada externa e sem shell.
    subprocess.run(comando, cwd=settings.BASE_DIR, check=True)  # noqa: S603


def fontes_sem_dados() -> list[str]:
    """Fontes que nunca foram carregadas com sucesso, na ordem da carga."""
    carregadas = set(
        ExecucaoIngestao.objects.filter(situacao=SituacaoExecucao.SUCESSO).values_list("fonte", flat=True)
    )
    return [fonte for fonte in Fonte.values if fonte not in carregadas]


def proxima_execucao(agora: datetime, dia: int, hora: int) -> datetime:
    """Próximo dia `dia` do mês, às `hora` horas, depois de `agora`."""
    candidata = agora.replace(day=dia, hour=hora, minute=0, second=0, microsecond=0)
    if candidata > agora:
        return candidata
    ano, mes = (agora.year + 1, 1) if agora.month == 12 else (agora.year, agora.month + 1)
    return candidata.replace(year=ano, month=mes)


class Command(BaseCommand):
    help = "Roda a ingestão de todas as fontes uma vez por mês e espera a próxima execução."

    def add_arguments(self, parser):
        # Até o dia 28, para existir em todos os meses.
        parser.add_argument(
            "--dia", type=int, default=1, choices=range(1, 29), metavar="1-28", help="Dia do mês (padrão: 1)."
        )
        parser.add_argument(
            "--hora", type=int, default=3, choices=range(24), metavar="0-23", help="Hora local (padrão: 3)."
        )
        parser.add_argument(
            "--agora", action="store_true", help="Roda uma vez ao iniciar, antes de esperar o agendamento."
        )
        parser.add_argument(
            "--carga-inicial",
            action="store_true",
            help="Ao iniciar, carrega as fontes que ainda não têm dados (a primeira carga, depois do docker compose up).",
        )

    def handle(self, *args, dia: int, hora: int, agora: bool, carga_inicial: bool, **opcoes):
        if agora:
            self.executar()
        elif carga_inicial and (faltando := fontes_sem_dados()):
            logger.info("Carga inicial dos dados: faltam %s", ", ".join(faltando))
            self.executar(inicial=True)
        while True:
            alvo = proxima_execucao(timezone.localtime(), dia, hora)
            logger.info("Próxima atualização dos dados: %s", alvo.strftime("%d/%m/%Y %H:%M"))
            self.esperar_ate(alvo)
            self.executar()

    def esperar_ate(self, alvo: datetime) -> None:
        # Em trechos de até 1 hora, para não depender de um único sleep longo.
        while (restante := (alvo - timezone.localtime()).total_seconds()) > 0:
            time.sleep(min(restante, timedelta(hours=1).total_seconds()))

    def executar(self, inicial: bool = False) -> None:
        nome = "Carga inicial dos dados" if inicial else "Atualização agendada dos dados"
        logger.info("%s: início", nome)
        try:
            # Na carga inicial, reaproveita os arquivos já baixados (uma carga interrompida
            # não baixa tudo de novo); as fontes já carregadas são puladas pelo hash.
            rodar_ingerir("--todas", *([] if inicial else ["--atualizar-arquivos"]))
        except Exception:
            # Uma falha (fonte fora do ar, outra carga rodando) não derruba o agendador: fica
            # no log e no histórico de execuções. O dashboard mostra o que falta e o comando
            # para tentar de novo; a atualização seguinte é no mês seguinte.
            logger.exception("%s: falhou", nome)
        else:
            logger.info("%s: concluída", nome)
