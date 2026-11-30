"""
Carga: gravação idempotente no banco.

`sincronizar` deixa uma tabela (ou uma parte dela, o "escopo") igual ao que a
fonte publica:

- registros novos são inseridos;
- registros que já existem (mesma chave única) são atualizados;
- registros do escopo que a fonte deixou de publicar são removidos.

Rodar a mesma carga duas vezes produz o mesmo resultado (idempotência): na
segunda vez, nada é inserido e nada é removido. A unicidade é garantida pelo
próprio banco (restrições UNIQUE; ver docs/modelagem.md).

A gravação usa o COPY do PostgreSQL, o caminho recomendado para carga em massa:
os registros vão de uma vez para uma tabela temporária e entram na tabela real
num único INSERT ... SELECT ... ON CONFLICT DO UPDATE. As restrições valem como
em qualquer INSERT, e tudo fica na transação do pipeline.
"""

import uuid
from collections.abc import Iterable, Sequence
from dataclasses import dataclass

from django.db import connection, models
from django.utils import timezone
from psycopg import sql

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


def _gravar(model: type[models.Model], registros: list[dict], chaves: list[str]) -> None:
    """
    Insere ou atualiza `registros` com COPY + INSERT ... ON CONFLICT DO UPDATE.

    Reproduz o que o `bulk_create(update_conflicts=True)` do Django faria: campos
    ausentes do registro recebem o valor padrão do model; `criado_em` só é gravado
    na inserção e `atualizado_em` a cada gravação; a chave primária automática fica
    a cargo do banco.
    """
    opcoes = model._meta
    agora = timezone.now()
    campos = [
        campo
        for campo in opcoes.concrete_fields
        # Chave automática: o banco gera. Chave natural (código IBGE ou INEP): vem no registro.
        if not (
            campo.primary_key
            and isinstance(campo, models.AutoField | models.BigAutoField | models.SmallAutoField)
        )
    ]
    # O registro usa o nome do campo ou o da coluna ("municipio" ou "municipio_id").
    por_nome = {campo.name: campo for campo in campos} | {campo.attname: campo for campo in campos}
    desconhecidos = set(registros[0]) - por_nome.keys()
    if desconhecidos:
        raise ValueError(f"{opcoes.label}: campos inexistentes no model: {sorted(desconhecidos)}")

    # De onde vem cada coluna, decidido uma vez (o Censo tem mais de 1 milhão de linhas):
    # data automática, chave do registro (com ou sem conversão) ou valor padrão do model.
    origens = []
    for campo in campos:
        chave = (
            campo.attname
            if campo.attname in registros[0]
            else campo.name
            if campo.name in registros[0]
            else None
        )
        if getattr(campo, "auto_now", False) or getattr(campo, "auto_now_add", False):
            origens.append(("fixo", agora))
        elif chave is None:
            origens.append(("fixo", campo.get_default()))
        elif isinstance(campo, models.JSONField):
            # JSON precisa do adaptador do driver; os demais tipos o psycopg grava direto.
            origens.append(("json", (chave, campo)))
        else:
            origens.append(("chave", chave))

    def linha(registro: dict) -> list:
        valores = []
        for tipo, origem in origens:
            if tipo == "chave":
                valores.append(registro[origem])
            elif tipo == "fixo":
                valores.append(origem)
            else:
                chave, campo = origem
                valores.append(campo.get_db_prep_save(registro[chave], connection))
        return valores

    # Identificadores montados com psycopg.sql: nomes de tabela e coluna vêm do model.
    tabela = sql.Identifier(opcoes.db_table)
    temporaria = sql.Identifier(f"carga_{uuid.uuid4().hex}")
    lista = sql.SQL(", ").join(sql.Identifier(campo.column) for campo in campos)
    conflito = sql.SQL(", ").join(sql.Identifier(opcoes.get_field(chave).column) for chave in chaves)
    atualizaveis = [
        campo.column
        for campo in campos
        if campo.attname not in chaves and not campo.primary_key and campo.name != "criado_em"
    ]
    acao = (
        sql.SQL("UPDATE SET {}").format(
            sql.SQL(", ").join(
                sql.SQL("{c} = EXCLUDED.{c}").format(c=sql.Identifier(c)) for c in atualizaveis
            )
        )
        if atualizaveis
        else sql.SQL("NOTHING")
    )

    with connection.cursor() as django_cursor:
        cursor = django_cursor.cursor  # cursor do psycopg, na mesma conexão e transação
        # Mesmos tipos de coluna da tabela real, sem as restrições (que valem no INSERT final).
        cursor.execute(
            sql.SQL("CREATE TEMP TABLE {} AS SELECT {} FROM {} WITH NO DATA").format(
                temporaria, lista, tabela
            )
        )
        try:
            with cursor.copy(sql.SQL("COPY {} ({}) FROM STDIN").format(temporaria, lista)) as copia:
                for registro in registros:
                    copia.write_row(linha(registro))
            cursor.execute(
                sql.SQL("INSERT INTO {} ({}) SELECT {} FROM {} ON CONFLICT ({}) DO {}").format(
                    tabela, lista, lista, temporaria, conflito, acao
                )
            )
        finally:
            cursor.execute(sql.SQL("DROP TABLE IF EXISTS {}").format(temporaria))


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

    if registros:
        _gravar(model, registros, chaves)

    removidas = 0
    if escopo is not None:
        pks_a_remover = [pk for chave, pk in existentes.items() if chave not in novas]
        for inicio in range(0, len(pks_a_remover), TAMANHO_DO_LOTE):
            lote = pks_a_remover[inicio : inicio + TAMANHO_DO_LOTE]
            removidas += model.objects.filter(pk__in=lote).delete()[0]

    atualizadas = len(novas & existentes.keys())
    return ResultadoCarga(inseridas=len(novas) - atualizadas, atualizadas=atualizadas, removidas=removidas)
