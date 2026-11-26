import pytest
from django.core.management import CommandError, call_command

from apps.ingestao.fontes import PIPELINES
from apps.ingestao.models import Fonte


def test_localidades_sao_a_primeira_fonte():
    assert next(iter(PIPELINES)) == Fonte.IBGE_LOCALIDADES
    assert set(PIPELINES) == set(Fonte.values)  # todas as fontes têm pipeline


def test_sem_fonte_informada_da_erro():
    with pytest.raises(CommandError, match="ao menos uma fonte"):
        call_command("ingerir")


def test_fonte_desconhecida_da_erro():
    with pytest.raises(CommandError, match="desconhecida"):
        call_command("ingerir", "PLANILHA_QUALQUER")


@pytest.mark.django_db
def test_executa_na_ordem_certa_mesmo_informando_fora_de_ordem(monkeypatch):
    executadas = []

    class PipelineFalso:
        def __init__(self, fonte):
            self.fonte = fonte

        def __call__(self, **opcoes):
            executadas.append((self.fonte, opcoes))
            return self

        def executar(self):
            from apps.ingestao.models import ExecucaoIngestao, SituacaoExecucao

            execucao = ExecucaoIngestao.objects.create(fonte=self.fonte)
            execucao.situacao = SituacaoExecucao.SUCESSO
            execucao.finalizada_em = execucao.iniciada_em
            execucao.save()
            return execucao

    falsos = {fonte: PipelineFalso(fonte) for fonte in PIPELINES}
    monkeypatch.setattr("apps.ingestao.management.commands.ingerir.PIPELINES", falsos)

    call_command("ingerir", "INEP_CENSO_ESCOLAR", "IBGE_LOCALIDADES", "--anos", "2025")

    assert [fonte for fonte, _ in executadas] == [Fonte.IBGE_LOCALIDADES, Fonte.INEP_CENSO_ESCOLAR]
    assert executadas[1][1]["anos"] == [2025]  # --anos só vale para o Censo
    assert "anos" not in executadas[0][1]
