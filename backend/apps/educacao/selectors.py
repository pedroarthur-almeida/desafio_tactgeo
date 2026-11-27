"""
Consultas de leitura e agregações da educação, usadas pela API.

As views não montam consultas: chamam estas funções, que podem ser testadas
e reaproveitadas (ver docs/decisoes/006-arquitetura-do-backend.md).
"""

from django.db.models import Max, Sum

from .choices import Rede
from .models import IdebMunicipal, ResumoCensoMunicipio

RECURSOS = {
    "internet_alunos": "escolas_com_internet_alunos",
    "biblioteca": "escolas_com_biblioteca",
    "laboratorio_informatica": "escolas_com_laboratorio_informatica",
    "laboratorio_ciencias": "escolas_com_laboratorio_ciencias",
    "quadra": "escolas_com_quadra",
    "agua_potavel": "escolas_com_agua_potavel",
    "esgoto": "escolas_com_esgoto",
    "acessibilidade": "escolas_com_acessibilidade",
}
QUANTIDADES = [
    "escolas",
    "matriculas",
    "matriculas_infantil",
    "matriculas_fundamental",
    "matriculas_medio",
    "matriculas_eja",
    "matriculas_profissional",
    "docentes",
    "turmas",
]


def edicao_mais_recente_do_ideb() -> int | None:
    return IdebMunicipal.objects.filter(ideb__isnull=False).aggregate(ano=Max("ano"))["ano"]


def ranking_ideb(
    *, ano: int, etapa: str, rede: str, uf: str | None = None, ordem: str = "melhores", limite: int = 10
) -> dict:
    """
    Municípios com maior (ou menor) IDEB numa edição, com a variação em
    relação à edição anterior (dois anos antes).
    """
    if ano is None:  # banco ainda sem dados do IDEB
        return {"total_municipios": 0, "resultados": []}
    base = IdebMunicipal.objects.da_etapa(etapa).da_rede(rede).com_resultado()
    if uf:
        base = base.filter(municipio__uf__sigla=uf.upper())

    anteriores = dict(base.do_ano(ano - 2).values_list("municipio_id", "ideb"))
    atuais = base.do_ano(ano).select_related("municipio__uf")
    ordenacao = ["-ideb", "municipio__nome"] if ordem == "melhores" else ["ideb", "municipio__nome"]

    linhas = []
    for posicao, resultado in enumerate(atuais.order_by(*ordenacao)[:limite], start=1):
        anterior = anteriores.get(resultado.municipio_id)
        linhas.append(
            {
                "posicao": posicao,
                "municipio": resultado.municipio_id,
                "municipio_nome": resultado.municipio.nome,
                "uf": resultado.municipio.uf.sigla,
                "ideb": float(resultado.ideb),
                "ideb_anterior": float(anterior) if anterior is not None else None,
                "variacao": round(float(resultado.ideb - anterior), 1) if anterior is not None else None,
            }
        )
    return {"total_municipios": atuais.count(), "resultados": linhas}


def totais_censo(
    *, rede: str = Rede.TOTAL, uf: str | None = None, municipio: int | None = None
) -> list[dict]:
    """
    Totais do Censo Escolar por ano, para o Brasil, uma UF ou um município,
    com o percentual de escolas que têm cada recurso de infraestrutura.
    """
    consulta = ResumoCensoMunicipio.objects.da_rede(rede)
    if municipio:
        consulta = consulta.filter(municipio_id=municipio)
    elif uf:
        consulta = consulta.da_uf(uf)

    campos = [*QUANTIDADES, *RECURSOS.values()]
    por_ano = consulta.values("ano").annotate(**{campo: Sum(campo) for campo in campos}).order_by("ano")

    totais = []
    for linha in por_ano:
        escolas = linha["escolas"]
        totais.append(
            {
                "ano": linha["ano"],
                **{campo: linha[campo] for campo in QUANTIDADES},
                "alunos_por_turma": round(linha["matriculas"] / linha["turmas"], 1)
                if linha["turmas"]
                else None,
                "percentual_escolas_com": {
                    recurso: round(100 * linha[coluna] / escolas, 1) for recurso, coluna in RECURSOS.items()
                },
            }
        )
    return totais
