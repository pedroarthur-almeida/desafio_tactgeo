"""
Consultas que cruzam domínios: resumo (cartões), tabela analítica por
município, desigualdade entre municípios e ficha do município.

Os insights estão descritos em docs/dados.md (seção "Insights"). Cálculos
mais pesados ficam em cache, com a chave presa à versão dos dados (ver
apps/ingestao/versao.py).
"""

import math
from collections import defaultdict

import numpy as np
from django.core.cache import cache
from django.db.models import Count, Max, Q, Sum

from apps.educacao.choices import AbrangenciaIdeb, Dependencia, Etapa, Rede
from apps.educacao.models import CensoEscola, IdebMunicipal, IdebOficial, ResumoCensoMunicipio
from apps.educacao.selectors import totais_censo
from apps.ingestao.versao import chave_versionada
from apps.socioeconomico.models import PibMunicipio, PopulacaoMunicipio
from apps.territorios.models import UF, Municipio

ANO_DA_ULTIMA_META = 2021  # o 1º ciclo de metas do IDEB terminou em 2021
VARIACAO_ATIPICA = 2.0  # pontos de IDEB entre duas edições
# "Aprova sem aprender": aprovação quase total com nota no quartil inferior do país.
RENDIMENTO_QUASE_TOTAL = 0.98
# Municípios parecidos: população entre metade e o dobro, PIB per capita até 1,5 vez
# maior ou menor, na mesma UF; "melhor" = IDEB pelo menos 0,5 ponto acima.
FAIXA_POPULACAO_PARES = 2.0
FAIXA_PIB_PARES = 1.5
VANTAGEM_MINIMA_PARES = 0.5
PARES_POR_MUNICIPIO = 3
# O esperado na UF compara o município com os da mesma UF: com poucos municípios, o
# intercepto da UF é quase a média deles e a diferença não diz nada (o DF tem um só; na
# rede estadual dos anos iniciais, PE tem dois). Abaixo disso, o esperado fica nulo.
MINIMO_MUNICIPIOS_ESPERADO = 10
# Comparações de matrículas começam no primeiro Censo com aulas presenciais. Em 2021 a
# educação infantil (sobretudo a privada) ainda estava no fundo da queda da pandemia:
# de 2021 para 2022 ela cresceu 30% na rede privada de PE, e contar a partir de 2021
# faria a volta parecer tendência.
ANO_BASE_MATRICULAS = 2022
DEPENDENCIAS_DA_REDE = {
    Rede.PUBLICA: (Dependencia.FEDERAL, Dependencia.ESTADUAL, Dependencia.MUNICIPAL),
    Rede.FEDERAL: (Dependencia.FEDERAL,),
    Rede.ESTADUAL: (Dependencia.ESTADUAL,),
    Rede.MUNICIPAL: (Dependencia.MUNICIPAL,),
}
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


def ultimo_ano_pib_per_capita(ate: int | None = None) -> int | None:
    """
    Último ano com PIB e população publicados (o per capita precisa dos dois). Com `ate`,
    o último até esse ano: o IDEB de 2005 se compara com o PIB de 2005, não com o atual.
    """
    anos_populacao = PopulacaoMunicipio.objects.values("ano")
    pib = PibMunicipio.objects.filter(ano__in=anos_populacao)
    if ate is not None:
        pib = pib.filter(ano__lte=ate)
    return pib.aggregate(ano=Max("ano"))["ano"]


def ultimo_ano_populacao(ate: int | None = None) -> int | None:
    populacao = PopulacaoMunicipio.objects.all()
    if ate is not None:
        populacao = populacao.filter(ano__lte=ate)
    return populacao.aggregate(ano=Max("ano"))["ano"]


def alunos_sem_internet(
    *, ano: int, rede: str = Rede.PUBLICA, uf: str | None = None, municipio: int | None = None
) -> dict[int, dict]:
    """
    Alunos (matrículas) por município em escolas da rede, separando os que estudam em
    escolas sem internet para uso dos alunos (IN_INTERNET_ALUNOS do Censo Escolar). Conta
    alunos, e não escolas: uma escola grande sem internet pesa mais que uma pequena.

    `sem_conexao` são os alunos em escolas sem internet nenhuma (IN_INTERNET). A diferença
    entre os dois é grande: em PE, em 2025, 1,1% dos alunos da rede pública estudam em
    escolas sem conexão, e 47,9% em escolas onde a internet não fica disponível para eles.
    """
    escolas = CensoEscola.objects.filter(
        ano=ano, dependencia__in=DEPENDENCIAS_DA_REDE.get(rede, ()), matriculas__gt=0
    )
    if uf:
        escolas = escolas.filter(escola__municipio__uf__sigla=uf.upper())
    if municipio:
        escolas = escolas.filter(escola__municipio_id=municipio)
    return {
        linha["escola__municipio_id"]: {
            "alunos": linha["alunos"],
            "sem_internet": linha["sem_internet"] or 0,
            "sem_conexao": linha["sem_conexao"] or 0,
        }
        for linha in escolas.values("escola__municipio_id").annotate(
            alunos=Sum("matriculas"),
            sem_internet=Sum("matriculas", filter=Q(tem_internet_alunos=False)),
            sem_conexao=Sum("matriculas", filter=Q(tem_internet=False)),
        )
    }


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


def resumo(*, uf: str | None = None, municipio: int | None = None, ano: int | None = None) -> dict:
    """
    Números principais de um recorte (Brasil, UF ou município). Com `ano` (a edição do
    IDEB), Censo Escolar, população e PIB são os desse ano ou do mais recente antes dele;
    sem Censo até lá (a série começa em 2021), os campos do Censo ficam nulos.

    Para Brasil e UF, o IDEB é o **oficial** do INEP (ponderado pelo número de
    alunos), e não a média dos municípios (ver docs/dados.md).
    """
    chave = chave_versionada(f"resumo:{uf or ''}:{municipio or ''}:{ano or ''}")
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

    def ate_o_ano(linhas):
        return [linha for linha in linhas if ano is None or linha["ano"] <= ano]

    censo_total = ate_o_ano(totais_censo(rede=Rede.TOTAL, uf=uf, municipio=municipio))
    censo_publico = ate_o_ano(totais_censo(rede=Rede.PUBLICA, uf=uf, municipio=municipio))
    ultimo = censo_total[-1] if censo_total else None
    penultimo = censo_total[-2] if len(censo_total) >= 2 else None

    ano_censo = ultimo["ano"] if ultimo else None
    internet = alunos_sem_internet(ano=ano_censo, uf=uf, municipio=municipio).values() if ano_censo else []
    total_alunos = sum(linha["alunos"] for linha in internet)
    total_sem = sum(linha["sem_internet"] for linha in internet)
    total_sem_conexao = sum(linha["sem_conexao"] for linha in internet)

    ano_populacao = (populacao_base.filter(ano__lte=ano) if ano else populacao_base).aggregate(
        ano=Max("ano")
    )["ano"]
    ano_pib = ultimo_ano_pib_per_capita(ate=ano)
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
                _variacao_percentual(ultimo["matriculas"], penultimo["matriculas"])
                if ultimo and penultimo
                else None
            ),
            "escolas_publicas_com_internet_alunos": {
                str(linha["ano"]): linha["percentual_escolas_com"]["internet_alunos"]
                for linha in censo_publico
            },
            "alunos_publica_sem_internet": {
                "alunos": total_alunos,
                "sem_internet": total_sem,
                "percentual": round(100 * total_sem / total_alunos, 1) if total_alunos else None,
                # Em escolas sem internet nenhuma (nem na administração).
                "percentual_sem_conexao": round(100 * total_sem_conexao / total_alunos, 1)
                if total_alunos
                else None,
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


# Campos pesados da tabela, dispensáveis quando se quer só a visão de conjunto:
# `pares` (municípios parecidos) e `percentual_escolas_com` (infraestrutura).
CAMPOS_DE_DETALHE = ("pares", "percentual_escolas_com")


def tabela_municipios(
    *,
    ano: int,
    etapa: str,
    rede: str,
    uf: str | None = None,
    municipio: int | None = None,
    detalhes: bool = True,
) -> dict:
    """
    Uma linha por município com IDEB, trajetória entre etapas, meta, contexto
    socioeconômico e infraestrutura, mais o **IDEB esperado pela riqueza**.

    O esperado vem de dois ajustes entre o IDEB e o logaritmo do PIB per capita:
    uma reta sobre todos os municípios do país (`modelo`) e outra com intercepto
    próprio por UF (`modelo_na_uf`, a usada pelo dashboard). O resíduo
    (observado − esperado) indica quem está acima ou abaixo do que a riqueza do
    município preveria. É uma associação estatística, não uma relação de causa.

    Com `detalhes=False`, as linhas saem sem `CAMPOS_DE_DETALHE` (cerca de 30% do
    tamanho no recorte do Brasil); com `municipio`, só a linha dele.
    """
    chave = chave_versionada(f"tabela:{ano}:{etapa}:{rede}")
    if (dados := cache.get(chave)) is None:
        dados = _calcular_tabela(ano, etapa, rede)
        cache.set(chave, dados)

    linhas = dados["municipios"]
    if uf:
        linhas = [linha for linha in linhas if linha["uf"] == uf.upper()]
    if municipio is not None:
        linhas = [linha for linha in linhas if linha["municipio"] == municipio]
    if not detalhes:
        linhas = [{k: v for k, v in linha.items() if k not in CAMPOS_DE_DETALHE} for linha in linhas]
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
        for r in ideb.filter(ano=ano, etapa=etapa, ideb__isnull=False).only(
            "municipio_id", "ideb", "nota_media_padronizada", "indicador_rendimento"
        )
    }
    notas = [float(r.nota_media_padronizada) for r in atual.values() if r.nota_media_padronizada is not None]
    nota_quartil_inferior = float(np.percentile(notas, 25)) if notas else None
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

    # PIB e população do ano da edição, ou do mais recente antes dela.
    ano_pib = ultimo_ano_pib_per_capita(ate=ano)
    pib = dict(PibMunicipio.objects.filter(ano=ano_pib).values_list("municipio_id", "pib"))
    pop_pib = dict(PopulacaoMunicipio.objects.filter(ano=ano_pib).values_list("municipio_id", "populacao"))
    ano_populacao = ultimo_ano_populacao(ate=ano)
    populacao = dict(
        PopulacaoMunicipio.objects.filter(ano=ano_populacao).values_list("municipio_id", "populacao")
    )

    # Censo do mesmo ano do IDEB (ou o mais recente anterior a ele).
    anos_censo = list(ResumoCensoMunicipio.objects.order_by("ano").values_list("ano", flat=True).distinct())
    ano_censo = max((a for a in anos_censo if a <= ano), default=None)
    censo = {
        r["municipio_id"]: r
        for r in ResumoCensoMunicipio.objects.filter(ano=ano_censo, rede=rede).values(
            "municipio_id", "escolas", "matriculas", *RECURSOS_DA_TABELA.values()
        )
    }
    internet = alunos_sem_internet(ano=ano_censo, rede=rede) if ano_censo else {}

    # Matrículas do ensino regular (infantil, fundamental e médio, todas as redes): a EJA
    # oscila muito entre anos e distorceria a tendência (ver docs/dados.md).
    censo_inicial = next((a for a in anos_censo if a >= ANO_BASE_MATRICULAS), None)
    regulares = defaultdict(dict)
    for r in ResumoCensoMunicipio.objects.filter(rede=Rede.TOTAL, ano__in=[censo_inicial, ano_censo]).values(
        "municipio_id", "ano", "matriculas_infantil", "matriculas_fundamental", "matriculas_medio"
    ):
        regulares[r["municipio_id"]][r["ano"]] = (
            (r["matriculas_infantil"] or 0)
            + (r["matriculas_fundamental"] or 0)
            + (r["matriculas_medio"] or 0)
        )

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
        nota = _numero(resultado.nota_media_padronizada)
        rendimento = _numero(resultado.indicador_rendimento)
        alunos = internet.get(codigo)
        reg = regulares.get(codigo, {})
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
            "nota_media": nota,
            "rendimento": rendimento,
            "aprova_sem_aprender": (
                rendimento >= RENDIMENTO_QUASE_TOTAL and nota <= nota_quartil_inferior
                if nota is not None and rendimento is not None and nota_quartil_inferior is not None
                else None
            ),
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
            "alunos": alunos["alunos"] if alunos else None,
            "alunos_sem_internet": alunos["sem_internet"] if alunos else None,
            "variacao_matriculas_regulares": _variacao_percentual(reg.get(ano_censo), reg.get(censo_inicial))
            if censo_inicial and ano_censo and censo_inicial < ano_censo
            else None,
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

    modelo_na_uf = _esperado_na_uf(linhas)
    _municipios_parecidos(linhas)

    linhas.sort(key=lambda linha: (linha["uf"], linha["municipio_nome"]))
    return {
        "parametros": {
            "ano": ano,
            "etapa": etapa,
            "rede": rede,
            "ano_pib_per_capita": ano_pib,
            "ano_censo": ano_censo,
            "ano_censo_inicial": censo_inicial,
            "nota_quartil_inferior": round(nota_quartil_inferior, 3)
            if nota_quartil_inferior is not None
            else None,
            "rendimento_quase_total": RENDIMENTO_QUASE_TOTAL,
        },
        "modelo": (
            {
                **{k: round(v, 4) if isinstance(v, float) else v for k, v in modelo.items()},
                "descricao": "IDEB = intercepto + inclinacao × ln(PIB per capita), ajustado sobre todos os municípios",
            }
            if modelo
            else None
        ),
        "modelo_na_uf": modelo_na_uf,
        "municipios": linhas,
    }


def _esperado_na_uf(linhas: list[dict]) -> dict | None:
    """
    IDEB esperado comparando cada município com os de mesma riqueza **na mesma UF**:
    reta com intercepto próprio por UF e inclinação comum (efeito fixo de UF). Sem
    isso, a política educacional de cada estado (o Ceará fica, em média, mais de um
    ponto acima da reta nacional) se mistura com a do município.
    """
    grupos = defaultdict(list)
    for linha in linhas:
        if linha["pib_per_capita"] and linha["pib_per_capita"] > 0:
            grupos[linha["uf"]].append(linha)
    grupos = {uf: g for uf, g in grupos.items() if len(g) >= MINIMO_MUNICIPIOS_ESPERADO}
    medias = {
        uf: (
            sum(math.log(m["pib_per_capita"]) for m in grupo) / len(grupo),
            sum(m["ideb"] for m in grupo) / len(grupo),
        )
        for uf, grupo in grupos.items()
    }
    sxy = sxx = 0.0
    for uf, grupo in grupos.items():
        mx, my = medias[uf]
        for m in grupo:
            dx = math.log(m["pib_per_capita"]) - mx
            sxy += dx * (m["ideb"] - my)
            sxx += dx * dx
    for linha in linhas:
        linha["ideb_esperado_na_uf"] = linha["diferenca_do_esperado_na_uf"] = None
    if sxx == 0:
        return None
    inclinacao = sxy / sxx
    for uf, grupo in grupos.items():
        mx, my = medias[uf]
        for m in grupo:
            esperado = my + inclinacao * (math.log(m["pib_per_capita"]) - mx)
            m["ideb_esperado_na_uf"] = round(esperado, 2)
            m["diferenca_do_esperado_na_uf"] = round(m["ideb"] - esperado, 2)
    return {
        "inclinacao": round(inclinacao, 4),
        "n": sum(len(g) for g in grupos.values()),
        "minimo_por_uf": MINIMO_MUNICIPIOS_ESPERADO,
        "descricao": "IDEB = intercepto da UF + inclinacao × ln(PIB per capita); compara com municípios de mesma riqueza na mesma UF",
    }


def _municipios_parecidos(linhas: list[dict]) -> None:
    """Para cada município, até três da mesma UF, de porte e renda parecidos, com IDEB melhor."""
    por_uf = defaultdict(list)
    for linha in linhas:
        por_uf[linha["uf"]].append(linha)
    for linha in linhas:
        pop, pib_pc = linha["populacao"], linha["pib_per_capita"]
        if not pop or not pib_pc:
            linha["pares"] = []
            continue
        candidatos = [
            outro
            for outro in por_uf[linha["uf"]]
            if outro is not linha
            and outro["populacao"]
            and outro["pib_per_capita"]
            and pop / FAIXA_POPULACAO_PARES <= outro["populacao"] <= pop * FAIXA_POPULACAO_PARES
            and pib_pc / FAIXA_PIB_PARES <= outro["pib_per_capita"] <= pib_pc * FAIXA_PIB_PARES
            and outro["ideb"] >= linha["ideb"] + VANTAGEM_MINIMA_PARES
        ]
        candidatos.sort(key=lambda outro: -outro["ideb"])
        linha["pares"] = [
            {"municipio": o["municipio"], "municipio_nome": o["municipio_nome"], "ideb": o["ideb"]}
            for o in candidatos[:PARES_POR_MUNICIPIO]
        ]


# ---------------------------------------------------------------------------
# Desigualdade entre municípios
# ---------------------------------------------------------------------------


def desigualdade(*, etapa: str, rede: str, uf: str | None = None) -> dict:
    """
    Distribuição do IDEB dos municípios em cada edição: 10º, 50º e 90º percentis e a
    amplitude entre os 10% melhores e os 10% piores, para o recorte e para o Brasil.
    Com UF, inclui a série de cada município (para o gráfico de pontos).
    """
    chave = chave_versionada(f"desigualdade:{etapa}:{rede}:{uf or ''}")
    if (dados := cache.get(chave)) is not None:
        return dados

    linhas = IdebMunicipal.objects.filter(etapa=etapa, rede=rede, ideb__isnull=False)
    if uf:
        UF.objects.get(sigla=uf.upper())  # 404 se a UF não existir
    valores = defaultdict(list)
    valores_uf = defaultdict(list)
    series = defaultdict(dict)
    nomes = {}
    for municipio, nome, sigla, ano, valor in linhas.values_list(
        "municipio_id", "municipio__nome", "municipio__uf__sigla", "ano", "ideb"
    ):
        valores[ano].append(float(valor))
        if uf and sigla == uf.upper():
            valores_uf[ano].append(float(valor))
            series[municipio][str(ano)] = float(valor)
            nomes[municipio] = nome

    def distribuicao(por_ano):
        return [
            {
                "ano": ano,
                "n": len(v),
                "p10": round(float(np.percentile(v, 10)), 2),
                "mediana": round(float(np.percentile(v, 50)), 2),
                "p90": round(float(np.percentile(v, 90)), 2),
                "amplitude": round(float(np.percentile(v, 90) - np.percentile(v, 10)), 2),
            }
            for ano, v in sorted(por_ano.items())
        ]

    dados = {
        "parametros": {"etapa": etapa, "rede": rede, "uf": uf.upper() if uf else None},
        "recorte": distribuicao(valores_uf) if uf else distribuicao(valores),
        "brasil": distribuicao(valores),
        "municipios": [
            {"municipio": codigo, "municipio_nome": nomes[codigo], "serie": serie}
            for codigo, serie in sorted(series.items(), key=lambda item: nomes[item[0]])
        ],
    }
    cache.set(chave, dados)
    return dados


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
            # IDEB oficial da UF e do Brasil, todas as redes, para comparar a evolução.
            "ideb_referencia": [
                {"abrangencia": abrangencia, "etapa": etapa, "rede": rede, "ano": ano, "ideb": _numero(valor)}
                for abrangencia, etapa, rede, ano, valor in IdebOficial.objects.filter(ideb__isnull=False)
                .filter(
                    Q(abrangencia=AbrangenciaIdeb.BRASIL) | Q(abrangencia=AbrangenciaIdeb.UF, uf=municipio.uf)
                )
                .order_by("abrangencia", "etapa", "rede", "ano")
                .values_list("abrangencia", "etapa", "rede", "ano", "ideb")
            ],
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


# ---------------------------------------------------------------------------
# Diagnóstico: anos finais que ficam para trás
# ---------------------------------------------------------------------------

PERDA_RELEVANTE = 20.0  # pontos percentuais de posição entre anos iniciais e finais
EDICOES_DA_RECORRENCIA = 4
MINIMO_DE_PERDAS = 3


def _posicoes(valores: dict[int, float]) -> dict[int, float]:
    """Posição percentual (0 a 100) de cada município entre todos do país."""
    ordenados = sorted(valores.items(), key=lambda item: item[1])
    total = len(ordenados)
    if total < 2:
        return {codigo: 50.0 for codigo in valores}
    posicoes, i = {}, 0
    while i < total:
        j = i
        while j + 1 < total and ordenados[j + 1][1] == ordenados[i][1]:
            j += 1
        media = 100 * ((i + j) / 2) / (total - 1)  # empates dividem a posição
        for k in range(i, j + 1):
            posicoes[ordenados[k][0]] = round(media, 1)
        i = j + 1
    return posicoes


def trajetoria_entre_etapas(*, rede: str, uf: str | None = None) -> dict:
    """
    Em cada edição, a posição do município entre todos do país nos anos iniciais e nos
    anos finais. Quem perde muitas posições de uma etapa para a outra em várias edições
    seguidas tem um problema recorrente nos anos finais, e não um resultado isolado.
    """
    chave = chave_versionada(f"trajetoria:{rede}:{uf or ''}")
    if (dados := cache.get(chave)) is not None:
        return dados
    if uf:
        UF.objects.get(sigla=uf.upper())

    por_etapa = defaultdict(lambda: defaultdict(dict))
    for municipio, etapa, ano, valor in IdebMunicipal.objects.filter(
        rede=rede, etapa__in=[Etapa.ANOS_INICIAIS, Etapa.ANOS_FINAIS], ideb__isnull=False
    ).values_list("municipio_id", "etapa", "ano", "ideb"):
        por_etapa[ano][etapa][municipio] = float(valor)

    anos = sorted(a for a, e in por_etapa.items() if e[Etapa.ANOS_INICIAIS] and e[Etapa.ANOS_FINAIS])
    perdas = defaultdict(dict)
    for ano in anos:
        iniciais = _posicoes(por_etapa[ano][Etapa.ANOS_INICIAIS])
        finais = _posicoes(por_etapa[ano][Etapa.ANOS_FINAIS])
        for codigo in iniciais.keys() & finais.keys():
            perdas[codigo][ano] = (iniciais[codigo], finais[codigo])

    municipios = Municipio.objects.com_uf()
    if uf:
        municipios = municipios.filter(uf__sigla=uf.upper())
    recentes = anos[-EDICOES_DA_RECORRENCIA:]
    linhas = []
    for m in municipios:
        serie = perdas.get(m.codigo)
        if not serie:
            continue
        diferencas = {ano: round(f - i, 1) for ano, (i, f) in serie.items()}
        nas_recentes = [diferencas[a] for a in recentes if a in diferencas]
        vezes = sum(1 for d in nas_recentes if d <= -PERDA_RELEVANTE)
        ultimo = max(serie)
        linhas.append(
            {
                "municipio": m.codigo,
                "municipio_nome": m.nome,
                "uf": m.uf.sigla,
                "ano": ultimo,
                "posicao_anos_iniciais": serie[ultimo][0],
                "posicao_anos_finais": serie[ultimo][1],
                "diferencas": {str(a): d for a, d in sorted(diferencas.items())},
                "perdas_recentes": vezes,
                "edicoes_recentes": len(nas_recentes),
                "recorrente": vezes >= MINIMO_DE_PERDAS,
            }
        )
    linhas.sort(key=lambda linha: (linha["uf"], linha["municipio_nome"]))
    dados = {
        "parametros": {
            "rede": rede,
            "uf": uf.upper() if uf else None,
            "edicoes": recentes,
            "perda_relevante": PERDA_RELEVANTE,
            "minimo_de_perdas": MINIMO_DE_PERDAS,
        },
        "municipios": linhas,
    }
    cache.set(chave, dados)
    return dados


# ---------------------------------------------------------------------------
# Evolução das matrículas
# ---------------------------------------------------------------------------

# Porte pela população do Censo Demográfico (limite superior, exclusivo).
PORTES = (
    ("ate_10_mil", "Até 10 mil habitantes", 10_000),
    ("10_a_20_mil", "10 a 20 mil", 20_000),
    ("20_a_50_mil", "20 a 50 mil", 50_000),
    ("50_a_100_mil", "50 a 100 mil", 100_000),
    ("100_a_500_mil", "100 a 500 mil", 500_000),
    ("500_mil_ou_mais", "500 mil ou mais", None),
)
ETAPAS_DO_CENSO = ("infantil", "fundamental", "medio", "eja", "profissional")


def _porte(populacao: int) -> str:
    return next(chave for chave, _, limite in PORTES if limite is None or populacao < limite)


def _regular(r: dict) -> int:
    return (r["matriculas_infantil"] or 0) + (r["matriculas_fundamental"] or 0) + (r["matriculas_medio"] or 0)


def evolucao_matriculas(*, uf: str | None = None, ano: int | None = None) -> dict:
    """
    Matrículas do Censo Escolar de ANO_BASE_MATRICULAS até `ano`: série por etapa
    (todas as redes), ensino regular da rede pública e da privada (recorte e Brasil),
    escolas e docentes, e a variação do ensino regular por porte do município.

    A população entra só como porte. As estimativas do IBGE posteriores ao Censo 2022
    foram recalibradas, e a diferença entre elas e o Censo não é crescimento real.
    """
    anos = list(
        ResumoCensoMunicipio.objects.filter(ano__gte=ANO_BASE_MATRICULAS)
        .order_by("ano")
        .values_list("ano", flat=True)
        .distinct()
    )
    if ano is not None:
        anos = [a for a in anos if a <= ano]
    if not anos:
        raise ResumoCensoMunicipio.DoesNotExist("Sem Censo Escolar até o ano pedido.")
    inicial, final = anos[0], anos[-1]

    chave = chave_versionada(f"matriculas:{uf or ''}:{final}")
    if (dados := cache.get(chave)) is not None:
        return dados

    if uf:
        UF.objects.get(sigla=uf.upper())  # 404 se a UF não existir

    campos = ("municipio_id", "municipio__uf__sigla", "ano", "rede", "escolas", "docentes") + tuple(
        f"matriculas_{e}" for e in ETAPAS_DO_CENSO
    )
    linhas = ResumoCensoMunicipio.objects.filter(
        ano__in=anos, rede__in=[Rede.TOTAL, Rede.PUBLICA, Rede.PRIVADA]
    ).values(*campos)

    vazia = {"escolas": 0, "docentes": 0, "regular_publica": 0, "regular_privada": 0}
    vazia.update(dict.fromkeys(ETAPAS_DO_CENSO, 0))
    serie = {a: dict(vazia) for a in anos}
    brasil = {a: {"regular_publica": 0, "regular_privada": 0} for a in anos}
    por_municipio = defaultdict(lambda: defaultdict(int))  # (municipio, rede, ano) -> regular

    for r in linhas:
        no_recorte = not uf or r["municipio__uf__sigla"] == uf.upper()
        ponto = serie[r["ano"]]
        if r["rede"] == Rede.TOTAL:
            if no_recorte:
                for etapa in ETAPAS_DO_CENSO:
                    ponto[etapa] += r[f"matriculas_{etapa}"] or 0
                ponto["escolas"] += r["escolas"]
                ponto["docentes"] += r["docentes"] or 0
            continue
        campo = "regular_publica" if r["rede"] == Rede.PUBLICA else "regular_privada"
        brasil[r["ano"]][campo] += _regular(r)
        if no_recorte:
            ponto[campo] += _regular(r)
            if r["ano"] in (inicial, final):
                por_municipio[r["municipio_id"]][(campo, r["ano"])] += _regular(r)

    # Porte: população do Censo Demográfico mais recente.
    ano_censo_pop = PopulacaoMunicipio.objects.filter(fonte="CENSO").aggregate(ano=Max("ano"))["ano"]
    municipios = Municipio.objects.filter(codigo__in=por_municipio.keys())
    populacao = dict(
        PopulacaoMunicipio.objects.filter(ano=ano_censo_pop, municipio__in=municipios).values_list(
            "municipio_id", "populacao"
        )
    )
    nomes = dict(municipios.values_list("codigo", "nome"))

    grupos = {c: defaultdict(int) for c, _, _ in PORTES}
    lista = []
    for codigo, valores in por_municipio.items():
        pop = populacao.get(codigo)
        if not pop:
            continue
        porte = _porte(pop)
        grupo = grupos[porte]
        grupo["municipios"] += 1
        for (campo, a), v in valores.items():
            grupo[f"{campo}:{a}"] += v
        lista.append(
            {
                "municipio": codigo,
                "municipio_nome": nomes[codigo],
                "populacao": pop,
                "porte": porte,
                "publica_inicial": valores[("regular_publica", inicial)],
                "publica_final": valores[("regular_publica", final)],
                "variacao_publica": _variacao_percentual(
                    valores[("regular_publica", final)], valores[("regular_publica", inicial)]
                ),
            }
        )

    portes = []
    for chave_porte, rotulo, _ in PORTES:
        g = grupos[chave_porte]
        if not g["municipios"]:
            continue
        pub = (g[f"regular_publica:{inicial}"], g[f"regular_publica:{final}"])
        pri = (g[f"regular_privada:{inicial}"], g[f"regular_privada:{final}"])
        portes.append(
            {
                "porte": chave_porte,
                "rotulo": rotulo,
                "municipios": g["municipios"],
                "publica_inicial": pub[0],
                "publica_final": pub[1],
                "privada_inicial": pri[0],
                "privada_final": pri[1],
                "variacao_publica": _variacao_percentual(pub[1], pub[0]),
                "variacao_privada": _variacao_percentual(pri[1], pri[0]),
                "participacao_privada": round(100 * pri[1] / (pub[1] + pri[1]), 1)
                if pub[1] + pri[1]
                else None,
            }
        )

    dados = {
        "parametros": {
            "uf": uf.upper() if uf else None,
            "ano_inicial": inicial,
            "ano_final": final,
            "ano_populacao_porte": ano_censo_pop,
        },
        "serie": [{"ano": a, **serie[a]} for a in anos],
        "brasil": [{"ano": a, **brasil[a]} for a in anos],
        "portes": portes,
        # Só com UF: no Brasil seriam 5.570 linhas que o painel não usa.
        "municipios": sorted(lista, key=lambda m: m["municipio_nome"]) if uf else [],
    }
    cache.set(chave, dados)
    return dados


# ---------------------------------------------------------------------------
# Cobertura do IDEB no recorte
# ---------------------------------------------------------------------------


def cobertura(*, ano: int, uf: str | None = None) -> dict:
    """
    Quantos municípios do recorte têm IDEB em cada etapa e rede da edição. Cada rede
    oferece etapas diferentes conforme o estado (os anos iniciais são quase todos
    municipais; o ensino médio, estadual): o painel usa isso para avisar quando o
    recorte tem poucos municípios.
    """
    municipios = Municipio.objects.all()
    resultados = IdebMunicipal.objects.filter(ano=ano, ideb__isnull=False)
    if uf:
        uf_obj = UF.objects.get(sigla=uf.upper())  # 404 se a UF não existir
        municipios = municipios.filter(uf=uf_obj)
        resultados = resultados.filter(municipio__uf=uf_obj)
    contagem = {
        (etapa, rede): n
        for etapa, rede, n in resultados.values("etapa", "rede")
        .annotate(n=Count("id"))
        .values_list("etapa", "rede", "n")
    }
    return {
        "parametros": {"ano": ano, "uf": uf.upper() if uf else None},
        "total_municipios": municipios.count(),
        "minimo_para_distribuicao": MINIMO_MUNICIPIOS_ESPERADO,
        "combinacoes": [
            {"etapa": etapa, "rede": rede, "municipios": contagem.get((etapa, rede), 0)}
            for etapa in Etapa.values
            for rede in (Rede.PUBLICA, Rede.MUNICIPAL, Rede.ESTADUAL)
        ],
    }
