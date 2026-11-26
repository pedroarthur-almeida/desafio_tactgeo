"""
Pipelines de cada fonte, na ordem em que devem ser executados.

As localidades vêm primeiro: todas as outras fontes apontam para municípios
e são validadas contra eles.
"""

from ..models import Fonte
from .ibge import LocalidadesPipeline, MalhasPipeline, PibPipeline, PopulacaoPipeline
from .inep_censo import CensoEscolarPipeline
from .inep_ideb import IdebMunicipiosPipeline, IdebOficialPipeline

PIPELINES = {
    Fonte.IBGE_LOCALIDADES: LocalidadesPipeline,
    Fonte.IBGE_MALHAS: MalhasPipeline,
    Fonte.IBGE_POPULACAO: PopulacaoPipeline,
    Fonte.IBGE_PIB: PibPipeline,
    Fonte.INEP_IDEB_MUNICIPIOS: IdebMunicipiosPipeline,
    Fonte.INEP_IDEB_OFICIAL: IdebOficialPipeline,
    Fonte.INEP_CENSO_ESCOLAR: CensoEscolarPipeline,
}
