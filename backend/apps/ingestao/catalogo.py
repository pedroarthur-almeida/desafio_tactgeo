"""
Catálogo das fontes de dados: endereços, edições e anos.

É o único lugar a alterar quando uma fonte publica dados novos (por exemplo,
o IDEB 2027 ou o Censo Escolar 2026). Ver docs/dados.md e
docs/decisoes/004-fontes-e-recortes-dos-dados.md.
"""

from dataclasses import dataclass

# ---------------------------------------------------------------------------
# INEP
# ---------------------------------------------------------------------------
# Cada edição do IDEB traz a série histórica completa; basta a mais recente.
IDEB_EDICAO = 2025
IDEB_BASE = "https://download.inep.gov.br/ideb/resultados"

# Etapa (código do model) -> trecho do nome do arquivo no INEP.
IDEB_ARQUIVOS_MUNICIPIOS = {
    "AI": "anos_iniciais",
    "AF": "anos_finais",
    "EM": "ensino_medio",
}

CENSO_ESCOLAR_ANOS = (2021, 2022, 2023, 2024, 2025)
# O INEP publicou o arquivo de 2025 com "_" no fim do nome.
CENSO_ESCOLAR_URL_ESPECIAL = {
    2025: "https://download.inep.gov.br/dados_abertos/microdados_censo_escolar_2025_.zip",
}


def url_ideb_municipios(etapa: str, edicao: int = IDEB_EDICAO) -> str:
    return f"{IDEB_BASE}/divulgacao_{IDEB_ARQUIVOS_MUNICIPIOS[etapa]}_municipios_{edicao}.zip"


def url_ideb_oficial(abrangencia: str, edicao: int = IDEB_EDICAO) -> str:
    """abrangencia: 'brasil' ou 'regioes_ufs'."""
    return f"{IDEB_BASE}/divulgacao_{abrangencia}_ideb_{edicao}.zip"


def url_censo_escolar(ano: int) -> str:
    return CENSO_ESCOLAR_URL_ESPECIAL.get(
        ano, f"https://download.inep.gov.br/dados_abertos/microdados_censo_escolar_{ano}.zip"
    )


# ---------------------------------------------------------------------------
# IBGE
# ---------------------------------------------------------------------------
IBGE_LOCALIDADES_MUNICIPIOS = "https://servicodados.ibge.gov.br/api/v1/localidades/municipios"
IBGE_MALHA_MUNICIPIOS = (
    "https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR"
    "?intrarregiao=municipio&formato=application/vnd.geo+json&qualidade=minima"
)
SIDRA_VALORES = "https://apisidra.ibge.gov.br/values"
SIDRA_PERIODOS = "https://servicodados.ibge.gov.br/api/v3/agregados/{tabela}/periodos"


@dataclass(frozen=True)
class TabelaSidra:
    nome: str
    tabela: int
    variavel: int


SIDRA_POPULACAO_ESTIMADA = TabelaSidra("populacao_estimada", tabela=6579, variavel=9324)
SIDRA_POPULACAO_CENSO = TabelaSidra("populacao_censo_2022", tabela=4709, variavel=93)
SIDRA_PIB = TabelaSidra("pib", tabela=5938, variavel=37)


def url_sidra(tabela: TabelaSidra, periodo: str) -> str:
    # n6/all = todos os municípios. A API limita cada consulta a 100 mil
    # valores, por isso as séries são consultadas um período por vez.
    return f"{SIDRA_VALORES}/t/{tabela.tabela}/n6/all/v/{tabela.variavel}/p/{periodo}"
