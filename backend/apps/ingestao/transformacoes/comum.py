"""Transformações usadas por mais de uma fonte."""

import re
import unicodedata
from decimal import ROUND_HALF_UP, Decimal

import pandas as pd

from apps.educacao.choices import MotivoAusencia

# Marcadores de ausência usados pelo INEP (notas de rodapé das planilhas do IDEB).
MARCADORES_DE_AUSENCIA = {
    "ND": MotivoAusencia.PARTICIPACAO_INSUFICIENTE,
    "ND*": MotivoAusencia.NAO_DIVULGACAO_SOLICITADA,
    "ND***": MotivoAusencia.EXTRAVIO_DE_PROVAS,
}
# Ordem de prioridade quando mais de um marcador aparece na mesma linha.
PRIORIDADE_DOS_MOTIVOS = [
    MotivoAusencia.EXTRAVIO_DE_PROVAS,
    MotivoAusencia.NAO_DIVULGACAO_SOLICITADA,
    MotivoAusencia.PARTICIPACAO_INSUFICIENTE,
]

_NUMERO = re.compile(r"^\s*(-?\d+(?:[.,]\d+)?)\s*(\**)\s*$")
_NOTA_DE_RODAPE = re.compile(r"\s*\(\d+\)")


def normalizar_texto(texto: str) -> str:
    """Minúsculas, sem acentos, espaços simples. Para comparar nomes entre fontes."""
    sem_acentos = unicodedata.normalize("NFKD", str(texto)).encode("ascii", "ignore").decode()
    return " ".join(sem_acentos.lower().split())


def remover_chamadas_de_rodape(texto: str) -> str:
    """'Total (3)(4)' -> 'Total'."""
    return _NOTA_DE_RODAPE.sub("", str(texto)).strip()


def interpretar_valores(serie: pd.Series) -> tuple[pd.Series, pd.Series, pd.Series]:
    """
    Converte uma coluna de valores escritos como texto pelo INEP.

    Devolve três séries alinhadas à original:
    - o número (float) ou NaN;
    - o motivo da ausência (um valor de MotivoAusencia) ou "";
    - se o número tinha asterisco de nota de rodapé (True/False).

    Exemplos: "5.8" -> 5.8 | "200,40" -> 200.4 | "195,00*" -> 195.0 (com
    asterisco) | "-" -> NaN | "ND*" -> NaN (não divulgação solicitada).
    """
    texto = serie.astype("string").str.strip()
    partes = texto.str.extract(_NUMERO)
    numero = pd.to_numeric(partes[0].str.replace(",", ".", regex=False), errors="coerce")
    asterisco = partes[1].fillna("").str.len().gt(0)
    motivo = texto.map(MARCADORES_DE_AUSENCIA).fillna("").astype(str)
    return numero.astype("float64"), motivo, asterisco.astype(bool)


def primeiro_motivo(motivos: pd.DataFrame) -> pd.Series:
    """Escolhe, por linha, o motivo de ausência mais grave entre várias colunas."""
    resultado = pd.Series("", index=motivos.index, dtype=object)
    for motivo in reversed(PRIORIDADE_DOS_MOTIVOS):
        resultado = resultado.mask(motivos.eq(motivo).any(axis=1), motivo)
    return resultado


def para_decimal(valor, casas: int) -> Decimal | None:
    """Float (ou NaN) -> Decimal com o número de casas da coluna do banco."""
    if valor is None or pd.isna(valor):
        return None
    quantum = Decimal(1).scaleb(-casas)
    return Decimal(str(valor)).quantize(quantum, rounding=ROUND_HALF_UP)


def para_registros(df: pd.DataFrame, decimais: dict[str, int] | None = None) -> list[dict]:
    """
    DataFrame -> lista de dicionários prontos para a carga: NaN vira None e as
    colunas de `decimais` viram Decimal com as casas indicadas.
    """
    decimais = decimais or {}
    registros = df.astype(object).where(df.notna(), None).to_dict("records")
    if decimais:
        for registro in registros:
            for coluna, casas in decimais.items():
                registro[coluna] = para_decimal(registro[coluna], casas)
    return registros


def fora_da_faixa(serie: pd.Series, minimo=None, maximo=None) -> pd.Series:
    """True onde há valor e ele está fora de [minimo, maximo] (nulos não contam)."""
    fora = pd.Series(False, index=serie.index)
    if minimo is not None:
        fora |= serie.notna() & (serie < minimo)
    if maximo is not None:
        fora |= serie.notna() & (serie > maximo)
    return fora
