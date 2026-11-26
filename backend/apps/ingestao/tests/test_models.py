from datetime import timedelta

import pytest
from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.ingestao.models import ExecucaoIngestao, Fonte, SituacaoExecucao


def test_execucao_comeca_em_andamento_e_sem_fim(db):
    execucao = ExecucaoIngestao.objects.create(fonte=Fonte.INEP_IDEB_MUNICIPIOS)

    assert execucao.situacao == SituacaoExecucao.EM_ANDAMENTO
    assert execucao.duracao is None


def test_execucao_finalizada_registra_duracao(db):
    execucao = ExecucaoIngestao.objects.create(fonte=Fonte.IBGE_PIB)
    execucao.situacao = SituacaoExecucao.SUCESSO
    execucao.finalizada_em = execucao.iniciada_em + timedelta(seconds=42)
    execucao.save()

    assert execucao.duracao == timedelta(seconds=42)


@pytest.mark.parametrize("situacao", [SituacaoExecucao.SUCESSO, SituacaoExecucao.FALHA])
def test_execucao_encerrada_exige_data_de_fim(db, situacao):
    with pytest.raises(IntegrityError), transaction.atomic():
        ExecucaoIngestao.objects.create(fonte=Fonte.IBGE_PIB, situacao=situacao)


def test_execucao_nao_termina_antes_de_comecar(db):
    execucao = ExecucaoIngestao.objects.create(fonte=Fonte.IBGE_PIB)
    execucao.situacao = SituacaoExecucao.FALHA
    execucao.finalizada_em = timezone.now() - timedelta(days=1)
    with pytest.raises(IntegrityError), transaction.atomic():
        execucao.save()


def test_execucao_recusa_fonte_desconhecida(db):
    with pytest.raises(IntegrityError), transaction.atomic():
        ExecucaoIngestao.objects.create(fonte="PLANILHA_QUALQUER")
