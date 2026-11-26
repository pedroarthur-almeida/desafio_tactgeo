"""Validações comuns aos pipelines (integridade referencial e duplicatas)."""

import pandas as pd

from apps.territorios.models import Municipio

from ..pipeline import Descartes


class ErroDeDependencia(Exception):
    """Uma fonte precisa de dados que outra fonte ainda não carregou."""


def codigos_de_municipios() -> set[int]:
    codigos = set(Municipio.objects.values_list("codigo", flat=True))
    if not codigos:
        raise ErroDeDependencia(
            "Nenhum município no banco. Execute antes a fonte IBGE_LOCALIDADES "
            "(python manage.py ingerir IBGE_LOCALIDADES)."
        )
    return codigos


def manter_municipios_existentes(
    df: pd.DataFrame, descartes: Descartes, coluna: str = "municipio_id"
) -> pd.DataFrame:
    """Integridade referencial: descarta linhas de municípios que não existem no IBGE."""
    existe = df[coluna].isin(codigos_de_municipios())
    descartes.registrar(df[~existe], "municipio_inexistente")
    return df[existe]


def remover_duplicatas(df: pd.DataFrame, chaves: list[str], descartes: Descartes) -> pd.DataFrame:
    """
    Unicidade: se a fonte trouxer a mesma chave mais de uma vez, todas as
    ocorrências são descartadas (não há como saber qual é a correta).
    """
    duplicada = df.duplicated(chaves, keep=False)
    descartes.registrar(df[duplicada], "chave_duplicada_na_fonte")
    return df[~duplicada]
