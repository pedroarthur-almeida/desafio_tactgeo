"""
Extração: download das fontes, com novas tentativas e verificação de HTTPS.

- O servidor do INEP não envia o certificado intermediário; ele é somado às
  autoridades padrão, sem desligar a verificação (docs/decisoes/005).
- O servidor do INEP derruba conexões de forma intermitente; cada download é
  tentado de novo com espera crescente.
- O arquivo é gravado primeiro com a extensão ".part" e só renomeado no fim:
  um download interrompido nunca é confundido com um arquivo completo.
"""

import hashlib
import logging
import tempfile
import time
from functools import cache
from pathlib import Path

import certifi
import requests
from django.conf import settings

logger = logging.getLogger(__name__)

TENTATIVAS = 4
ESPERA_INICIAL_SEGUNDOS = 2
TIMEOUT_SEGUNDOS = (15, 180)  # (conexão, leitura)
CERTIFICADO_INTERMEDIARIO_INEP = settings.BASE_DIR / "certs" / "rnp-icpedu-gr46-ov-tls-ca-2025.pem"


class ErroDeDownload(Exception):
    """Falha definitiva ao obter uma fonte, depois de todas as tentativas."""


@cache
def _bundle_de_certificados() -> str:
    bundle = Path(tempfile.gettempdir()) / "plataforma-indicadores-ca-bundle.pem"
    bundle.write_text(
        Path(certifi.where()).read_text(encoding="utf-8")
        + "\n"
        + CERTIFICADO_INTERMEDIARIO_INEP.read_text(encoding="utf-8"),
        encoding="utf-8",
    )
    return str(bundle)


@cache
def sessao() -> requests.Session:
    s = requests.Session()
    s.headers["User-Agent"] = "plataforma-indicadores/1.0 (ETL de dados publicos)"
    s.verify = _bundle_de_certificados()
    return s


def _com_novas_tentativas(acao, descricao: str):
    for tentativa in range(1, TENTATIVAS + 1):
        try:
            return acao()
        except requests.RequestException as erro:
            if tentativa == TENTATIVAS:
                raise ErroDeDownload(f"{descricao}: {erro}") from erro
            espera = ESPERA_INICIAL_SEGUNDOS * 2 ** (tentativa - 1)
            logger.warning(
                "Falha em %s (tentativa %d/%d): %s. Nova tentativa em %ds.",
                descricao,
                tentativa,
                TENTATIVAS,
                erro,
                espera,
            )
            time.sleep(espera)
    raise AssertionError("inalcançável")


def baixar_arquivo(url: str, destino: Path, *, substituir: bool = False) -> Path:
    """
    Baixa `url` para `destino`. Se o arquivo já existe, é reaproveitado,
    a menos que `substituir=True` (para buscar uma versão nova da fonte).
    """
    if destino.exists() and not substituir:
        logger.info("Usando arquivo já baixado: %s", destino.name)
        return destino

    destino.parent.mkdir(parents=True, exist_ok=True)
    temporario = destino.with_suffix(destino.suffix + ".part")

    def _baixar():
        with sessao().get(url, stream=True, timeout=TIMEOUT_SEGUNDOS) as resposta:
            resposta.raise_for_status()
            with open(temporario, "wb") as arquivo:
                for bloco in resposta.iter_content(chunk_size=1 << 20):
                    arquivo.write(bloco)

    logger.info("Baixando %s", url)
    _com_novas_tentativas(_baixar, f"download de {url}")
    temporario.replace(destino)
    logger.info("Baixado: %s (%.1f MB)", destino.name, destino.stat().st_size / 1e6)
    return destino


def obter_json(url: str, destino: Path | None = None):
    """
    Consulta uma API JSON. Se `destino` for informado, a resposta é guardada
    (cópia da origem, para auditoria e para reprocessar sem acessar a API).
    """

    def _consultar():
        resposta = sessao().get(url, timeout=TIMEOUT_SEGUNDOS)
        resposta.raise_for_status()
        return resposta

    resposta = _com_novas_tentativas(_consultar, f"consulta a {url}")
    if destino is not None:
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.write_bytes(resposta.content)
    return resposta.json()


def hash_de_arquivos(*caminhos: Path) -> str:
    """SHA-256 do conteúdo dos arquivos, na ordem dada."""
    h = hashlib.sha256()
    for caminho in caminhos:
        with open(caminho, "rb") as arquivo:
            for bloco in iter(lambda: arquivo.read(1 << 20), b""):
                h.update(bloco)
    return h.hexdigest()
