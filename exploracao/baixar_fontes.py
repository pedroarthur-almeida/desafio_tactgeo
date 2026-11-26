"""
Baixa as fontes de dados brutas para a exploração (etapa 2).

Destino: <DATA_DIR>/raw/. DATA_DIR vem do .env; sem ela, usa data/ do
repositório (ver caminhos.py).

Uso (a partir da raiz do repositório):
    python exploracao/baixar_fontes.py

Arquivos que já existem são mantidos (não são baixados de novo).
O download definitivo, usado pela ingestão, será implementado no ETL (etapa 4).
"""

import sys
import tempfile
import time
from pathlib import Path

import certifi
import requests

from caminhos import DATA_DIR, RAIZ, RAW

# O servidor do INEP não envia o certificado intermediário. Ele é somado às
# autoridades padrão, sem desligar a verificação (ver backend/certs/README.md).
CERT_INTERMEDIARIO_INEP = RAIZ / "backend" / "certs" / "rnp-icpedu-gr46-ov-tls-ca-2025.pem"


def criar_bundle_certificados() -> str:
    bundle = Path(tempfile.gettempdir()) / "plataforma-indicadores-ca-bundle.pem"
    bundle.write_text(
        Path(certifi.where()).read_text(encoding="utf-8")
        + "\n"
        + CERT_INTERMEDIARIO_INEP.read_text(encoding="utf-8"),
        encoding="utf-8",
    )
    return str(bundle)


SESSAO = requests.Session()
SESSAO.headers["User-Agent"] = "plataforma-indicadores/0.1 (exploracao de dados publicos)"
SESSAO.verify = criar_bundle_certificados()

# Cada edição do IDEB traz a série histórica completa; basta a mais recente.
INEP_IDEB_EDICAO = 2025
INEP_IDEB = {
    etapa: f"https://download.inep.gov.br/ideb/resultados/divulgacao_{etapa}_municipios_{INEP_IDEB_EDICAO}.zip"
    for etapa in ("anos_iniciais", "anos_finais", "ensino_medio")
}
# Valores oficiais agregados (não equivalem à média dos municípios).
INEP_IDEB_AGREGADOS = {
    "brasil": f"https://download.inep.gov.br/ideb/resultados/divulgacao_brasil_ideb_{INEP_IDEB_EDICAO}.zip",
    "regioes_ufs": f"https://download.inep.gov.br/ideb/resultados/divulgacao_regioes_ufs_ideb_{INEP_IDEB_EDICAO}.zip",
}
INEP_CENSO_ESCOLAR = {
    2021: "https://download.inep.gov.br/dados_abertos/microdados_censo_escolar_2021.zip",
    2022: "https://download.inep.gov.br/dados_abertos/microdados_censo_escolar_2022.zip",
    2023: "https://download.inep.gov.br/dados_abertos/microdados_censo_escolar_2023.zip",
    2024: "https://download.inep.gov.br/dados_abertos/microdados_censo_escolar_2024.zip",
    # O nome do arquivo de 2025 publicado pelo INEP termina com "_".
    2025: "https://download.inep.gov.br/dados_abertos/microdados_censo_escolar_2025_.zip",
}

IBGE_LOCALIDADES = "https://servicodados.ibge.gov.br/api/v1/localidades/municipios"
IBGE_MALHA = (
    "https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR"
    "?intrarregiao=municipio&formato=application/vnd.geo+json&qualidade=minima"
)
SIDRA = "https://apisidra.ibge.gov.br/values"
# A API do SIDRA limita cada consulta a 100 mil valores; por isso as séries
# por município são baixadas um ano de cada vez.
SIDRA_POPULACAO_ESTIMADA = {"tabela": 6579, "variavel": 9324}
SIDRA_POPULACAO_CENSO_2022 = {"tabela": 4709, "variavel": 93}
SIDRA_PIB = {"tabela": 5938, "variavel": 37}


def baixar(url: str, destino: Path, tentativas: int = 3) -> None:
    if destino.exists():
        print(f"  já existe: {destino.relative_to(DATA_DIR)}")
        return
    destino.parent.mkdir(parents=True, exist_ok=True)
    for tentativa in range(1, tentativas + 1):
        try:
            with SESSAO.get(url, stream=True, timeout=120) as r:
                r.raise_for_status()
                temporario = destino.with_suffix(destino.suffix + ".part")
                with open(temporario, "wb") as f:
                    for bloco in r.iter_content(chunk_size=1 << 20):
                        f.write(bloco)
                temporario.replace(destino)
            print(f"  baixado: {destino.relative_to(DATA_DIR)} ({destino.stat().st_size / 1e6:.1f} MB)")
            return
        except requests.RequestException as erro:
            print(f"  falha ({tentativa}/{tentativas}) em {url}: {erro}")
            time.sleep(2 * tentativa)
    sys.exit(f"Não foi possível baixar {url}")


def periodos_sidra(tabela: int) -> list[str]:
    url = f"https://servicodados.ibge.gov.br/api/v3/agregados/{tabela}/periodos"
    return [p["id"] for p in SESSAO.get(url, timeout=60).json()]


def baixar_serie_sidra(nome: str, tabela: int, variavel: int) -> None:
    for periodo in periodos_sidra(tabela):
        url = f"{SIDRA}/t/{tabela}/n6/all/v/{variavel}/p/{periodo}"
        baixar(url, RAW / "ibge" / "sidra" / nome / f"{periodo}.json")


def main() -> None:
    print("INEP – IDEB")
    for etapa, url in INEP_IDEB.items():
        baixar(url, RAW / "inep" / "ideb" / f"ideb_municipios_{etapa}_{INEP_IDEB_EDICAO}.zip")
    for abrangencia, url in INEP_IDEB_AGREGADOS.items():
        baixar(url, RAW / "inep" / "ideb" / f"ideb_{abrangencia}_{INEP_IDEB_EDICAO}.zip")

    print("INEP – Microdados do Censo Escolar")
    for ano, url in INEP_CENSO_ESCOLAR.items():
        baixar(url, RAW / "inep" / "censo_escolar" / f"microdados_censo_escolar_{ano}.zip")

    print("IBGE – Localidades")
    baixar(IBGE_LOCALIDADES, RAW / "ibge" / "localidades_municipios.json")

    print("IBGE – Malha municipal")
    baixar(IBGE_MALHA, RAW / "ibge" / "malha_municipios_br.geojson")

    print("IBGE – SIDRA")
    baixar_serie_sidra("populacao_estimada", **SIDRA_POPULACAO_ESTIMADA)
    baixar_serie_sidra("populacao_censo_2022", **SIDRA_POPULACAO_CENSO_2022)
    baixar_serie_sidra("pib", **SIDRA_PIB)

    print("Concluído.")


if __name__ == "__main__":
    main()
