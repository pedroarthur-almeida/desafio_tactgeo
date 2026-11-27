"""
Consultas que cruzam domínios: resumo (cartões), tabela analítica por
município (base dos insights do dashboard) e ficha do município.

Os insights estão descritos em docs/dados.md ("Insights que vão além de
mostrar números"). Cálculos mais pesados ficam em cache, que o ETL limpa ao
terminar uma carga.
"""

import math

import numpy as np
from django.core.cache import cache
from django.db.models import Max, Sum

from apps.educacao.choices import AbrangenciaIdeb, Etapa, Rede
from apps.educacao.models import IdebMunicipal, IdebOficial, ResumoCensoMunicipio
from apps.educacao.selectors import totais_censo
from apps.socioeconomico.models import PibMunicipio, PopulacaoMunicipio
from apps.territorios.models import UF, Municipio

ANO_DA_ULTIMA_META = 2021  # o 1º ciclo de metas do IDEB terminou em 2021
VARIACAO_ATIPICA = 2.0  # pontos de IDEB entre duas edições
RECURSOS_DA_TABELA = {
    "internet_alunos": "escolas_com_internet_alunos",
    "biblioteca": "escolas_com_biblioteca",
    "laboratorio_ciencias": "escolas_com_laboratorio_ciencias",
    "quadra": "escolas_com_quadra",
}


def _numero(valor):
    return float(valor) if valor is not None else None


def _variacao(atual, anterior, casas=1):
    if atual is None or anterior is None:
        return None
    return round(float(atual) - float(anterior), casas)


def _variacao_percentual(atual, anterior):
    if not atual or not anterior:
        return None
    return round(100 * (atual - anterior) / anterior, 1)


# ---------------------------------------------------------------------------
# Anos de referência
# ---------------------------------------------------------------------------


def ultimo_ano_censo() -> int | None:
    return ResumoCensoMunicipio.objects.aggregate(ano=Max("ano"))["ano"]


def ultimo_ano_pib_per_capita() -> int | None:
    """Último ano com PIB e população publicados (o per capita precisa dos dois)."""
    anos_populacao = PopulacaoMunicipio.objects.values("ano")
    return PibMunicipio.objects.filter(ano__in=anos_populacao).aggregate(ano=Max("ano"))["ano"]


# ---------------------------------------------------------------------------
# Resumo (cartões do dashboard)
# ---------------------------------------------------------------------------


# Rede usada nos cartões: a pública; se a fonte não publicar a pública para a
# etapa, a estadual. Caso real: o INEP não publica a rede "Pública" do ensino
# médio por UF (só Estadual, Privada e Total); a rede estadual responde por
# quase todo o ensino médio público dos estados.
REDES_DOS_CARTOES = (Rede.PUBLICA, Rede.ESTADUAL)


def _ideb_por_etapa(consulta) -> list[dict]:
    """Última edição de cada etapa, com a anterior, a variação e a meta de 2021."""
    resultado = []
    for etapa in Etapa.values:
        for rede in REDES_DOS_CARTOES:
            serie = {
                linha.ano: linha
                for linha in consulta.filter(etapa=etapa, rede=rede).order_by("ano")
                if linha.ideb is not None or linha.meta is not None
            }
            anos = [ano for ano, linha in serie.items() if linha.ideb is not None]
            if anos:
                break
        else:
            continue
        ano = max(anos)
        anterior = serie.get(ano - 2)
        meta_2021 = serie.get(ANO_DA_ULTIMA_META)
        resultado.append(
            {
                "etapa": etapa,
                "rede": rede,
                "ano": ano,
                "ideb": _numero(serie[ano].ideb),
                "ideb_anterior": _numero(anterior.ideb) if anterior else None,
                "variacao": _variacao(serie[ano].ideb, anterior.ideb if anterior else None),
                "ideb_2021": _numero(meta_2021.ideb) if meta_2021 else None,
                "meta_2021": _numero(meta_2021.meta) if meta_2021 else None,
            }
        )
    return resultado


def resumo(*, uf: str | None = None, municipio: int | None = None) -> dict:
    """
    Números principais de um recorte (Brasil, UF ou município).

    Para Brasil e UF, o IDEB é o **oficial** do INEP (ponderado pelo número de
    alunos), e não a média dos municípios (ver docs/dados.md).
    """
    chave = f"resumo:{uf or ''}:{municipio or ''}"
    if (dados := cache.get(chave)) is not None:
        return dados

    if municipio:
        local = Municipio.objects.com_uf().get(codigo=municipio)
        recorte = {
            "abrangencia": "MUNICIPIO",
            "codigo": local.codigo,
            "nome": local.nome,
            "uf": local.uf.sigla,
        }
        ideb = IdebMunicipal.objects.filter(municipio=local)
        populacao_base = PopulacaoMunicipio.objects.filter(municipio=local)
        pib_base = PibMunicipio.objects.filter(municipio=local)
    elif uf:
        local = UF.objects.get(sigla=uf.upper())
        recorte = {"abrangencia": "UF", "codigo": local.codigo, "nome": local.nome, "uf": local.sigla}
        ideb = IdebOficial.objects.filter(abrangencia=AbrangenciaIdeb.UF, uf=local)
        populacao_base = PopulacaoMunicipio.objects.filter(municipio__uf=local)
        pib_base = PibMunicipio.objects.filter(municipio__uf=local)
    else:
        recorte = {"abrangencia": "BRASIL", "codigo": None, "nome": "Brasil", "uf": None}
        ideb = IdebOficial.objects.filter(abrangencia=AbrangenciaIdeb.BRASIL)
        populacao_base = PopulacaoMunicipio.objects.all()
        pib_base = PibMunicipio.objects.all()

    censo_total = totais_censo(rede=Rede.TOTAL, uf=uf, municipio=municipio)
    censo_publico = totais_censo(rede=Rede.PUBLICA, uf=uf, municipio=municipio)
    ultimo, penultimo = (censo_total[-1], censo_total[-2]) if len(censo_total) >= 2 else (None, None)

    ano_populacao = populacao_base.aggregate(ano=Max("ano"))["ano"]
    ano_pib = ultimo_ano_pib_per_capita()
    pib = pib_base.filter(ano=ano_pib).aggregate(total=Sum("pib"))["total"] if ano_pib else None
    populacao_do_pib = populacao_base.filter(ano=ano_pib).aggregate(total=Sum("populacao"))["total"]

    dados = {
        "recorte": recorte,
        "ideb": _ideb_por_etapa(ideb),
        "censo": {
            "ano": ultimo["ano"] if ultimo else None,
            "escolas": ultimo["escolas"] if ultimo else None,
            "matriculas": ultimo["matriculas"] if ultimo else None,
            "matriculas_variacao_percentual": (
                _variacao_percentual(ultimo["matriculas"], penultimo["matriculas"]) if ultimo else None
            ),
            "escolas_publicas_com_internet_alunos": {
                str(linha["ano"]): linha["percentual_escolas_com"]["internet_alunos"]
                for linha in censo_publico
            },
        },
        "populacao": {
            "ano": ano_populacao,
            "valor": populacao_base.filter(ano=ano_populacao).aggregate(total=Sum("populacao"))["total"],
        },
        "pib_per_capita": {
            "ano": ano_pib,
            "valor": round(pib / populacao_do_pib, 2) if pib and populacao_do_pib else None,
        },
    }
    cache.set(chave, dados)
    return dados


# ---------------------------------------------------------------------------
# Tabela analítica por município (insights)
# ---------------------------------------------------------------------------


def _ajustar_reta(x: list[float], y: list[float]) -> dict | None:
    """Mínimos quadrados de y = a + b·x, com o coeficiente de correlação."""
    if len(x) < 3:
        return None
    inclinacao, intercepto = np.polyfit(x, y, 1)
    correlacao = float(np.corrcoef(x, y)[0, 1])
    return {"intercepto": float(intercepto), "inclinacao": float(inclinacao), "r": correlacao, "n": len(x)}


def tabela_municipios(*, ano: int, etapa: str, rede: str, uf: str | None = None) -> dict:
    """
    Uma linha por município com IDEB, trajetória entre etapas, meta, contexto
    socioeconômico e infraestrutura, mais o **IDEB esperado pela riqueza**.

    O esperado vem de uma reta ajustada sobre **todos** os municípios do país
    (IDEB × logaritmo do PIB per capita). O resíduo (observado − esperado)
    indica quem está acima ou abaixo do que a riqueza do município preveria.
    É uma associação estatística, não uma relação de causa.
    """
    chave = f"tabela:{ano}:{etapa}:{rede}"
    if (dados := cache.get(chave)) is None:
        dados = _calcular_tabela(ano, etapa, rede)
        cache.set(chave, dados)

    linhas = dados["municipios"]
    if uf:
        linhas = [linha for linha in linhas if linha["uf"] == uf.upper()]
    return {**dados, "municipios": linhas}


def _calcular_tabela(ano: int, etapa: str, rede: str) -> dict:
    municipios = {
        m.codigo: {
            "municipio": m.codigo,
            "municipio_nome": m.nome,
            "uf": m.uf.sigla,
            "regiao": m.uf.regiao.sigla,
        }
        for m in Municipio.objects.com_uf()
    }

    ideb = IdebMunicipal.objects.filter(rede=rede)
    atual = {
        r.municipio_id: r
        for r in ideb.filter(ano=ano, etapa=etapa, ideb__isnull=False).only("municipio_id", "ideb")
    }
    anterior = dict(ideb.filter(ano=ano - 2, etapa=etapa).values_list("municipio_id", "ideb"))
    de_2021 = {
        m: (i, meta)
        for m, i, meta in ideb.filter(ano=ANO_DA_ULTIMA_META, etapa=etapa).values_list(
            "municipio_id", "ideb", "meta"
        )
    }
    por_etapa = {
        e: dict(ideb.filter(ano=ano, etapa=e).values_list("municipio_id", "ideb")) for e in Etapa.values
    }

    ano_pib = ultimo_ano_pib_per_capita()
    pib = dict(PibMunicipio.objects.filter(ano=ano_pib).values_list("municipio_id", "pib"))
    pop_pib = dict(PopulacaoMunicipio.objects.filter(ano=ano_pib).values_list("municipio_id", "populacao"))
    ano_populacao = PopulacaoMunicipio.objects.aggregate(ano=Max("ano"))["ano"]
    populacao = dict(
        PopulacaoMunicipio.objects.filter(ano=ano_populacao).values_list("municipio_id", "populacao")
    )

    # Censo do mesmo ano do IDEB (ou o mais recente anterior a ele).
    anos_censo = sorted(ResumoCensoMunicipio.objects.values_list("ano", flat=True).distinct())
    ano_censo = max((a for a in anos_censo if a <= ano), default=None)
    censo = {
        r["municipio_id"]: r
        for r in ResumoCensoMunicipio.objects.filter(ano=ano_censo, rede=rede).values(
            "municipio_id", "escolas", "matriculas", *RECURSOS_DA_TABELA.values()
        )
    }

    linhas, xs, ys = [], [], []
    for codigo, resultado in atual.items():
        base = municipios.get(codigo)
        if base is None:
            continue
        valor = float(resultado.ideb)
        valor_anterior = anterior.get(codigo)
        ideb_2021, meta_2021 = de_2021.get(codigo, (None, None))
        pib_pc = pib[codigo] / pop_pib[codigo] if pib.get(codigo) and pop_pib.get(codigo) else None
        dados_censo = censo.get(codigo)
        linha = {
            **base,
            "ideb": valor,
            "ideb_anterior": _numero(valor_anterior),
            "variacao": _variacao(valor, valor_anterior),
            "variacao_atipica": valor_anterior is not None
            and abs(valor - float(valor_anterior)) >= VARIACAO_ATIPICA,
            "ideb_2021": _numero(ideb_2021),
            "meta_2021": _numero(meta_2021),
            "atingiu_meta_2021": (ideb_2021 >= meta_2021)
            if ideb_2021 is not None and meta_2021 is not None
            else None,
            "ideb_por_etapa": {e: _numero(por_etapa[e].get(codigo)) for e in Etapa.values},
            "populacao": populacao.get(codigo),
            "pib_per_capita": round(pib_pc, 2) if pib_pc else None,
            "escolas": dados_censo["escolas"] if dados_censo else None,
            "matriculas": dados_censo["matriculas"] if dados_censo else None,
            "percentual_escolas_com": (
                {
                    recurso: round(100 * dados_censo[coluna] / dados_censo["escolas"], 1)
                    for recurso, coluna in RECURSOS_DA_TABELA.items()
                }
                if dados_censo
                else None
            ),
        }
        linhas.append(linha)
        if pib_pc and pib_pc > 0:
            xs.append(math.log(pib_pc))
            ys.append(valor)

    modelo = _ajustar_reta(xs, ys)
    for linha in linhas:
        if modelo and linha["pib_per_capita"]:
            esperado = modelo["intercepto"] + modelo["inclinacao"] * math.log(linha["pib_per_capita"])
            linha["ideb_esperado"] = round(esperado, 2)
            linha["diferenca_do_esperado"] = round(linha["ideb"] - esperado, 2)
        else:
            linha["ideb_esperado"] = linha["diferenca_do_esperado"] = None

    linhas.sort(key=lambda linha: (linha["uf"], linha["municipio_nome"]))
    return {
        "parametros": {
            "ano": ano,
            "etapa": etapa,
            "rede": rede,
            "ano_pib_per_capita": ano_pib,
            "ano_censo": ano_censo,
        },
        "modelo": (
            {
                **{k: round(v, 4) if isinstance(v, float) else v for k, v in modelo.items()},
                "descricao": "IDEB = intercepto + inclinacao × ln(PIB per capita), ajustado sobre todos os municípios",
            }
            if modelo
            else None
        ),
        "municipios": linhas,
    }


# ---------------------------------------------------------------------------
# Ficha do município
# ---------------------------------------------------------------------------


def ficha_municipio(codigo: int) -> dict:
    """Tudo sobre um município: resumo, séries históricas e comparação com a UF e o Brasil."""
    municipio = Municipio.objects.com_uf().get(codigo=codigo)
    serie_ideb = [
        {"etapa": etapa, "ano": ano, "rede": rede, "ideb": _numero(valor), "meta": _numero(meta)}
        for etapa, ano, rede, valor, meta in IdebMunicipal.objects.filter(municipio=municipio)
        .order_by("etapa", "rede", "ano")
        .values_list("etapa", "ano", "rede", "ideb", "meta")
    ]
    pib = {
        linha.ano: {"ano": linha.ano, "pib": linha.pib, "pib_per_capita": linha.pib_per_capita}
        for linha in PibMunicipio.objects.filter(municipio=municipio).com_per_capita().order_by("ano")
    }
    return {
        "municipio": {
            "codigo": municipio.codigo,
            "nome": municipio.nome,
            "uf": municipio.uf.sigla,
            "uf_nome": municipio.uf.nome,
            "regiao": municipio.uf.regiao.nome,
        },
        "resumo": resumo(municipio=codigo),
        "comparacao": {
            "uf": resumo(uf=municipio.uf.sigla)["ideb"],
            "brasil": resumo()["ideb"],
        },
        "series": {
            "ideb": serie_ideb,
            "censo": totais_censo(rede=Rede.TOTAL, municipio=codigo),
            "populacao": list(
                PopulacaoMunicipio.objects.filter(municipio=municipio)
                .order_by("ano")
                .values("ano", "populacao", "fonte")
            ),
            "pib": [
                {
                    **valor,
                    "pib_per_capita": round(valor["pib_per_capita"], 2) if valor["pib_per_capita"] else None,
                }
                for valor in pib.values()
            ],
        },
    }
