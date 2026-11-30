"""
Comando de ingestão.

Exemplos (a partir de backend/):

    python manage.py ingerir --todas                  # todas as fontes, na ordem certa
    python manage.py ingerir IBGE_LOCALIDADES         # uma fonte
    python manage.py ingerir INEP_CENSO_ESCOLAR --anos 2024 2025
    python manage.py ingerir --todas --forcar         # recarrega mesmo sem mudança na origem
    python manage.py ingerir --todas --atualizar-arquivos   # baixa de novo os arquivos do INEP
"""

from django.core.cache import cache
from django.core.management.base import BaseCommand, CommandError
from django.db import DatabaseError

from apps.ingestao.fontes import PIPELINES
from apps.ingestao.models import Fonte, SituacaoExecucao
from apps.ingestao.trava import CargaEmAndamento, uma_carga_por_vez


class Command(BaseCommand):
    help = "Executa o ETL: extrai, transforma e carrega as fontes de dados no banco."

    def add_arguments(self, parser):
        parser.add_argument(
            "fontes",
            nargs="*",
            metavar="FONTE",
            help=f"Fontes a carregar: {', '.join(Fonte.values)}.",
        )
        parser.add_argument("--todas", action="store_true", help="Carrega todas as fontes, na ordem certa.")
        parser.add_argument(
            "--forcar",
            action="store_true",
            help="Carrega mesmo que a origem seja igual à da última carga bem-sucedida.",
        )
        parser.add_argument(
            "--atualizar-arquivos",
            action="store_true",
            help="Baixa de novo os arquivos do INEP em vez de reaproveitar os já baixados.",
        )
        parser.add_argument(
            "--anos",
            nargs="+",
            type=int,
            metavar="ANO",
            help="Anos do Censo Escolar a carregar (padrão: todos os do catálogo).",
        )

    def handle(self, *args, fontes, todas, forcar, atualizar_arquivos, anos, **opcoes):
        if not fontes and not todas:
            raise CommandError("Informe ao menos uma fonte ou use --todas.")
        desconhecidas = sorted(set(fontes) - set(Fonte.values))
        if desconhecidas:
            raise CommandError(
                f"Fonte(s) desconhecida(s): {', '.join(desconhecidas)}. Opções: {', '.join(Fonte.values)}."
            )
        # Sempre na ordem de PIPELINES (as localidades primeiro), mesmo que
        # as fontes tenham sido informadas em outra ordem.
        selecionadas = [f for f in PIPELINES if todas or f in fontes]

        try:
            with uma_carga_por_vez():
                self._carregar(selecionadas, forcar, atualizar_arquivos, anos)
        except CargaEmAndamento as erro:
            raise CommandError(str(erro)) from erro

    def _carregar(self, selecionadas, forcar, atualizar_arquivos, anos) -> None:
        resultados = []
        for fonte in selecionadas:
            parametros = {"forcar": forcar, "atualizar_arquivos": atualizar_arquivos}
            if fonte == Fonte.INEP_CENSO_ESCOLAR and anos:
                parametros["anos"] = anos
            self.stdout.write(self.style.MIGRATE_HEADING(f"\n>> {Fonte(fonte).label}"))
            try:
                execucao = PIPELINES[fonte](**parametros).executar()
            except Exception as erro:
                self._resumo(resultados)
                raise CommandError(
                    f"Falha em {fonte}: {erro}. As fontes seguintes não foram executadas. "
                    "Detalhes no log e em ExecucaoIngestao (admin)."
                ) from erro
            resultados.append(execucao)
            self.stdout.write(self._linha(execucao))
            # A cada fonte, e não só no fim: quem abre o dashboard durante a carga
            # vê os dados já carregados. As chaves do cache também mudam com a
            # versão dos dados (apps/ingestao/versao.py), o que cobre uma carga
            # interrompida antes de chegar aqui.
            self._limpar_cache(execucao)

        self._resumo(resultados)

    def _limpar_cache(self, execucao) -> None:
        """Os dados mudaram: as respostas da API guardadas em cache deixam de valer."""
        if execucao.situacao != SituacaoExecucao.SUCESSO:
            return
        try:
            cache.clear()
            self.stdout.write("   Cache da API limpo.")
        except DatabaseError:
            self.stderr.write(
                "   Aviso: não foi possível limpar o cache da API. "
                "Rode 'python manage.py createcachetable' (ver README)."
            )

    def _linha(self, execucao) -> str:
        texto = (
            f"   {execucao.get_situacao_display()} em {execucao.duracao.total_seconds():.1f}s | "
            f"lidas {execucao.linhas_lidas:,} | inseridas {execucao.linhas_inseridas:,} | "
            f"atualizadas {execucao.linhas_atualizadas:,} | removidas {execucao.linhas_removidas:,} | "
            f"descartadas {execucao.linhas_descartadas:,}"
        ).replace(",", ".")
        if execucao.descartes_por_motivo:
            texto += "\n   descartes: " + ", ".join(
                f"{motivo}={quantidade}" for motivo, quantidade in execucao.descartes_por_motivo.items()
            )
        estilo = self.style.SUCCESS if execucao.situacao != SituacaoExecucao.FALHA else self.style.ERROR
        return estilo(texto)

    def _resumo(self, resultados) -> None:
        if resultados:
            total = sum((e.duracao.total_seconds() for e in resultados), 0.0)
            self.stdout.write(
                self.style.SUCCESS(f"\n{len(resultados)} fonte(s) processada(s) em {total:.1f}s.")
            )
