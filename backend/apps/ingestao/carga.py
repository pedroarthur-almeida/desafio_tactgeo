"""
Carga: gravação idempotente no banco.

`sincronizar` deixa uma tabela (ou uma parte dela, o "escopo") igual ao que a
fonte publica:

- registros novos são inseridos;
- registros que já existem (mesma chave única) são atualizados;
- registros do escopo que a fonte deixou de publicar são removidos.

Rodar a mesma carga duas vezes produz o mesmo resultado (idempotência): na
segunda vez, nada é inserido e nada é removido. A unicidade é garantida pelo
próprio banco (restrições UNIQUE; ver docs/modelagem.md) e a gravação usa
INSERT ... ON CONFLICT DO UPDATE (bulk_create com update_conflicts).
"""

from collections.abc import Iterable, Sequence
from dataclasses import dataclass

from django.db import models

TAMANHO_DO_LOTE = 2_000


@dataclass
class ResultadoCarga:
    inseridas: int = 0
    atualizadas: int = 0
    removidas: int = 0

    def __add__(self, outro: "ResultadoCarga") -> "ResultadoCarga":
        return ResultadoCarga(
            self.inseridas + outro.inseridas,
            self.atualizadas + outro.atualizadas,
            self.removidas + outro.removidas,
        )


def _colunas(model: type[models.Model], campos: Sequence[str]) -> list[str]:
    """Nome das colunas (para chaves estrangeiras, 'municipio' -> 'municipio_id')."""
    return [model._meta.get_field(campo).attname for campo in campos]


def sincronizar(
    model: type[models.Model],
    registros: Iterable[dict],
    *,
    campos_unicos: Sequence[str],
    escopo: models.Q | None = None,
) -> ResultadoCarga:
    """
    Grava `registros` em `model` de forma idempotente.

    - `registros`: dicionários com os valores de cada linha, usando o nome das
      colunas (ex.: 'municipio_id').
    - `campos_unicos`: os campos da restrição de unicidade do model.
    - `escopo`: a parte da tabela que esta carga representa por inteiro (ex.:
      `Q(ano=2025)`). Registros do escopo ausentes em `registros` são
      removidos. Sem escopo, nada é removido.

    Deve ser chamada dentro de uma transação (o pipeline já faz isso).
    """
    chaves = _colunas(model, campos_unicos)
    registros = list(registros)
    if not registros and escopo is None:
        return ResultadoCarga()

    consulta = model.objects.filter(escopo) if escopo is not None else model.objects.all()
    existentes = {tuple(linha[1:]): linha[0] for linha in consulta.values_list("pk", *chaves)}
    novas = {tuple(registro[c] for c in chaves) for registro in registros}

    campos_atualizaveis = [
        campo.name
        for campo in model._meta.concrete_fields
        if not campo.primary_key and campo.attname not in chaves and campo.name != "criado_em"
    ]
    model.objects.bulk_create(
        [model(**registro) for registro in registros],
        batch_size=TAMANHO_DO_LOTE,
        update_conflicts=True,
        unique_fields=list(campos_unicos),
        update_fields=campos_atualizaveis,
    )

    removidas = 0
    if escopo is not None:
        pks_a_remover = [pk for chave, pk in existentes.items() if chave not in novas]
        for inicio in range(0, len(pks_a_remover), TAMANHO_DO_LOTE):
            lote = pks_a_remover[inicio : inicio + TAMANHO_DO_LOTE]
            removidas += model.objects.filter(pk__in=lote).delete()[0]

    atualizadas = len(novas & existentes.keys())
    return ResultadoCarga(inseridas=len(novas) - atualizadas, atualizadas=atualizadas, removidas=removidas)
