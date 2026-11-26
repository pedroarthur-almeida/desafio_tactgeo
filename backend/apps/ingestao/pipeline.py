"""
Estrutura comum dos pipelines de ETL.

Cada fonte é um `Pipeline` que implementa três passos:

    extrair()            -> baixa/consulta a fonte e devolve os arquivos de origem
    transformar(origem)  -> lê, limpa, padroniza e valida; separa descartes
    carregar(dados)      -> grava no banco de forma idempotente (ver carga.py)

O método `executar()` cuida do resto, igual para todas as fontes:

- registra a execução em `ExecucaoIngestao` (início, fim, situação, contagens,
  descartes por motivo, mensagem de erro);
- calcula o hash da origem e pula a carga se ela for igual à da última carga
  bem-sucedida (a menos que `forcar=True`);
- faz a carga dentro de uma transação: ou grava tudo, ou nada;
- salva os registros descartados em CSV, com o motivo de cada um.
"""

import logging
import traceback
from abc import ABC, abstractmethod
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path

import pandas as pd
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from .carga import ResultadoCarga
from .download import hash_de_arquivos
from .models import ExecucaoIngestao, SituacaoExecucao

logger = logging.getLogger(__name__)


@dataclass
class Descartes:
    """Registros que não podem ser gravados, com o motivo de cada um."""

    por_motivo: Counter = field(default_factory=Counter)
    _linhas: list[pd.DataFrame] = field(default_factory=list)

    def registrar(self, linhas: pd.DataFrame, motivo: str) -> None:
        if linhas.empty:
            return
        self.por_motivo[motivo] += len(linhas)
        self._linhas.append(linhas.assign(motivo_descarte=motivo))

    @property
    def total(self) -> int:
        return sum(self.por_motivo.values())

    def salvar(self, caminho: Path) -> Path | None:
        if not self._linhas:
            return None
        caminho.parent.mkdir(parents=True, exist_ok=True)
        pd.concat(self._linhas, ignore_index=True).to_csv(caminho, index=False, encoding="utf-8")
        return caminho


@dataclass
class DadosTransformados:
    """Saída de `transformar`: dados prontos para a carga e o que foi descartado."""

    tabelas: dict[str, pd.DataFrame]
    linhas_lidas: int
    descartes: Descartes = field(default_factory=Descartes)
    # Correções feitas na origem (ex.: coluna com nome errado), registradas na execução.
    observacoes: list[str] = field(default_factory=list)


class ErroDeQualidade(Exception):
    """Descartes inesperados acima do limite: a carga é interrompida antes de gravar."""


# Se mais que esta fração das linhas lidas for descartada por motivos
# inesperados, algo mudou na fonte (ex.: formato da planilha) e a carga para.
LIMITE_DE_DESCARTES_INESPERADOS = 0.05


class Pipeline(ABC):
    fonte: str  # um valor de models.Fonte
    # Motivos de descarte que são filtros do próprio desenho (ex.: escolas
    # paralisadas) e não indicam problema na fonte; não contam para o limite.
    motivos_esperados: frozenset[str] = frozenset()

    def __init__(self, *, forcar: bool = False, atualizar_arquivos: bool = False):
        self.forcar = forcar
        self.atualizar_arquivos = atualizar_arquivos

    # --- passos implementados por cada fonte ----------------------------------

    @abstractmethod
    def extrair(self) -> list[Path]:
        """Obtém a fonte e devolve os arquivos de origem (usados no hash)."""

    @abstractmethod
    def transformar(self, origem: list[Path]) -> DadosTransformados: ...

    @abstractmethod
    def carregar(self, dados: DadosTransformados) -> ResultadoCarga: ...

    def parametros(self) -> dict:
        """Parâmetros registrados na execução (ex.: anos, edição)."""
        return {}

    # --- execução -------------------------------------------------------------

    @property
    def pasta_bruta(self) -> Path:
        return settings.DATA_DIR / "raw"

    def ultimo_hash_carregado(self) -> str | None:
        ultima = (
            ExecucaoIngestao.objects.filter(fonte=self.fonte, situacao=SituacaoExecucao.SUCESSO)
            .exclude(hash_arquivo="")
            .order_by("-iniciada_em")
            .first()
        )
        return ultima.hash_arquivo if ultima else None

    def executar(self) -> ExecucaoIngestao:
        execucao = ExecucaoIngestao.objects.create(fonte=self.fonte, parametros=self.parametros())
        logger.info("[%s] Início da execução %s", self.fonte, execucao.pk)
        try:
            origem = self.extrair()
            execucao.hash_arquivo = hash_de_arquivos(*origem)

            if not self.forcar and execucao.hash_arquivo == self.ultimo_hash_carregado():
                logger.info("[%s] Origem igual à da última carga; nada a fazer.", self.fonte)
                return self._finalizar(execucao, SituacaoExecucao.SEM_ALTERACOES)

            dados = self.transformar(origem)
            for observacao in dados.observacoes:
                logger.warning("[%s] Correção na origem: %s", self.fonte, observacao)
            if dados.observacoes:
                execucao.parametros = {**execucao.parametros, "correcoes_na_origem": dados.observacoes}
            execucao.linhas_lidas = dados.linhas_lidas
            execucao.linhas_descartadas = dados.descartes.total
            execucao.descartes_por_motivo = dict(dados.descartes.por_motivo)

            # Os descartes são salvos antes da carga, para que fiquem
            # disponíveis para análise mesmo se a carga for interrompida.
            arquivo_descartes = dados.descartes.salvar(
                settings.DATA_DIR / "processed" / "descartes" / f"{self.fonte.lower()}_{execucao.pk}.csv"
            )
            if arquivo_descartes:
                execucao.parametros = {**execucao.parametros, "arquivo_descartes": str(arquivo_descartes)}

            self._verificar_qualidade(dados)

            with transaction.atomic():
                resultado = self.carregar(dados)

            execucao.linhas_inseridas = resultado.inseridas
            execucao.linhas_atualizadas = resultado.atualizadas
            execucao.linhas_removidas = resultado.removidas
            return self._finalizar(execucao, SituacaoExecucao.SUCESSO)

        except Exception as erro:
            execucao.mensagem_erro = f"{type(erro).__name__}: {erro}\n\n{traceback.format_exc()}"
            self._finalizar(execucao, SituacaoExecucao.FALHA)
            logger.exception("[%s] Falha na execução %s", self.fonte, execucao.pk)
            raise

    def _verificar_qualidade(self, dados: DadosTransformados) -> None:
        inesperados = sum(
            quantidade
            for motivo, quantidade in dados.descartes.por_motivo.items()
            if motivo not in self.motivos_esperados
        )
        if dados.linhas_lidas and inesperados / dados.linhas_lidas > LIMITE_DE_DESCARTES_INESPERADOS:
            raise ErroDeQualidade(
                f"{inesperados} de {dados.linhas_lidas} linhas descartadas por motivos inesperados "
                f"({inesperados / dados.linhas_lidas:.1%}, limite {LIMITE_DE_DESCARTES_INESPERADOS:.0%}). "
                "A fonte pode ter mudado de formato; nada foi gravado. Veja o arquivo de descartes."
            )

    def _finalizar(self, execucao: ExecucaoIngestao, situacao: str) -> ExecucaoIngestao:
        execucao.situacao = situacao
        execucao.finalizada_em = timezone.now()
        execucao.save()
        logger.info(
            "[%s] %s em %.1fs | lidas=%d inseridas=%d atualizadas=%d removidas=%d descartadas=%d %s",
            self.fonte,
            execucao.get_situacao_display(),
            execucao.duracao.total_seconds(),
            execucao.linhas_lidas,
            execucao.linhas_inseridas,
            execucao.linhas_atualizadas,
            execucao.linhas_removidas,
            execucao.linhas_descartadas,
            execucao.descartes_por_motivo or "",
        )
        return execucao
