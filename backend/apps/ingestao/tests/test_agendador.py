from datetime import datetime
from unittest import mock

import pytest

from apps.ingestao.management.commands.agendar_ingestao import Command, proxima_execucao, rodar_ingerir
from apps.ingestao.models import ExecucaoIngestao, Fonte, SituacaoExecucao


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
        "apps.ingestao.management.commands.agendar_ingestao.rodar_ingerir",
        side_effect=RuntimeError("fonte fora do ar"),
    ) as chamada:
        Command().executar()  # não propaga a exceção
    chamada.assert_called_once_with("--todas", "--atualizar-arquivos")


class _Pronto(Exception):
    """Interrompe o laço do agendador depois da carga inicial."""


def _rodar_ate_esperar(**opcoes):
    """Roda o agendador até ele começar a esperar a atualização mensal."""
    caminho = "apps.ingestao.management.commands.agendar_ingestao"
    with (
        mock.patch(f"{caminho}.rodar_ingerir") as chamada,
        mock.patch.object(Command, "esperar_ate", side_effect=_Pronto),
        pytest.raises(_Pronto),
    ):
        Command().handle(dia=1, hora=3, agora=False, **opcoes)
    return chamada


def _carregada(fonte):
    execucao = ExecucaoIngestao.objects.create(fonte=fonte)
    execucao.situacao, execucao.finalizada_em = SituacaoExecucao.SUCESSO, execucao.iniciada_em
    execucao.save()


@pytest.mark.django_db
def test_carga_inicial_carrega_quando_falta_alguma_fonte():
    for fonte in Fonte.values[:-1]:  # todas menos o Censo, como numa carga interrompida
        _carregada(fonte)

    chamada = _rodar_ate_esperar(carga_inicial=True)

    # Sem --atualizar-arquivos: reaproveita o que já foi baixado; o hash pula o que já foi carregado.
    chamada.assert_called_once_with("--todas")


@pytest.mark.django_db
def test_carga_inicial_nao_roda_com_os_dados_completos_ou_desligada():
    assert _rodar_ate_esperar(carga_inicial=False).call_count == 0  # banco vazio, mas desligada
    for fonte in Fonte.values:
        _carregada(fonte)
    assert _rodar_ate_esperar(carga_inicial=True).call_count == 0  # reiniciar não baixa nada


def test_carga_roda_em_processo_separado():
    """O processo da carga termina e devolve a memória; o agendador não fica com ela."""
    with mock.patch("apps.ingestao.management.commands.agendar_ingestao.subprocess.run") as rodar:
        rodar_ingerir("--todas")
    comando = rodar.call_args.args[0]
    assert comando[1:] == ["manage.py", "ingerir", "--todas"]
    assert rodar.call_args.kwargs["check"] is True
