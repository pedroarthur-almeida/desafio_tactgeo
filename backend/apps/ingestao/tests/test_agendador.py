from datetime import datetime
from unittest import mock

import pytest

from apps.ingestao.management.commands.agendar_ingestao import Command, proxima_execucao


@pytest.mark.parametrize(
    ("agora", "esperado"),
    [
        (datetime(2026, 11, 28, 15, 0), datetime(2026, 12, 1, 3, 0)),  # já passou neste mês
        (datetime(2026, 12, 1, 2, 59), datetime(2026, 12, 1, 3, 0)),  # ainda hoje
        (datetime(2026, 12, 1, 3, 0), datetime(2027, 1, 1, 3, 0)),  # na hora exata: próximo mês
        (datetime(2026, 12, 20, 10, 0), datetime(2027, 1, 1, 3, 0)),  # virada do ano
    ],
)
def test_proxima_execucao_e_no_dia_e_hora_do_mes(agora, esperado):
    assert proxima_execucao(agora, dia=1, hora=3) == esperado


def test_falha_na_ingestao_nao_derruba_o_agendador():
    with mock.patch(
        "apps.ingestao.management.commands.agendar_ingestao.call_command",
        side_effect=RuntimeError("fonte fora do ar"),
    ) as chamada:
        Command().executar()  # não propaga a exceção
    chamada.assert_called_once_with("ingerir", "--todas", "--atualizar-arquivos")
