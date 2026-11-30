"""
Versão dos dados carregados, usada nas chaves do cache da API.

Cada fonte grava os dados numa transação e só depois marca a execução como
concluída com sucesso. O id da última execução bem-sucedida identifica, portanto,
o estado do banco: quando uma fonte termina, as chaves mudam e nenhuma resposta
calculada antes (vazia, no meio de uma carga, ou com dados antigos) volta a ser
servida. Isso vale mesmo se a carga for interrompida antes do fim, quando o
comando ingerir não chega a limpar o cache.
"""

from django.db.models import Max

from .models import ExecucaoIngestao, SituacaoExecucao


def versao_dos_dados() -> int:
    """Id da última execução do ETL concluída com sucesso; 0 se ainda não houve nenhuma."""
    sucessos = ExecucaoIngestao.objects.filter(situacao=SituacaoExecucao.SUCESSO)
    return sucessos.aggregate(versao=Max("id"))["versao"] or 0


def chave_versionada(chave: str) -> str:
    """
    Chave de cache presa à versão dos dados. Precisa ser calculada antes da consulta
    que gera a resposta: assim, uma resposta montada durante uma carga fica guardada
    sob a versão anterior, que deixa de ser lida quando a carga da fonte termina.
    """
    return f"v{versao_dos_dados()}:{chave}"
