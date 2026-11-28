"""
Agendador da atualização dos dados: roda o `ingerir` uma vez por mês, no dia e na
hora configurados, e fica esperando a próxima execução.

Exemplos (a partir de backend/):

    python manage.py agendar_ingestao                    # dia 1, às 3h (padrão)
    python manage.py agendar_ingestao --dia 15 --hora 2
    python manage.py agendar_ingestao --agora            # roda uma vez já e continua agendado

No Docker, é o serviço `agendador` (docker-compose.yml). A carga baixa de novo os
arquivos do INEP (`--atualizar-arquivos`); o ETL compara o hash da origem e pula
as fontes que não mudaram, então uma execução sem novidades não altera o banco.
"""

import logging
import time
from datetime import datetime, timedelta

from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.utils import timezone

logger = logging.getLogger("apps.ingestao")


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

    def handle(self, *args, dia: int, hora: int, agora: bool, **opcoes):
        if agora:
            self.executar()
        while True:
            alvo = proxima_execucao(timezone.localtime(), dia, hora)
            logger.info("Próxima atualização dos dados: %s", alvo.strftime("%d/%m/%Y %H:%M"))
            self.esperar_ate(alvo)
            self.executar()

    def esperar_ate(self, alvo: datetime) -> None:
        # Em trechos de até 1 hora, para não depender de um único sleep longo.
        while (restante := (alvo - timezone.localtime()).total_seconds()) > 0:
            time.sleep(min(restante, timedelta(hours=1).total_seconds()))

    def executar(self) -> None:
        logger.info("Atualização agendada dos dados: início")
        try:
            call_command("ingerir", "--todas", "--atualizar-arquivos")
        except Exception:
            # Uma falha (fonte fora do ar, por exemplo) não derruba o agendador: fica no
            # log e no histórico de execuções, e a próxima tentativa é no mês seguinte.
            logger.exception("Atualização agendada dos dados: falhou")
        else:
            logger.info("Atualização agendada dos dados: concluída")
