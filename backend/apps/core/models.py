from django.contrib.auth.models import AbstractUser
from django.db import models


class Usuario(AbstractUser):
    """
    Usuário do sistema (apenas para o admin do Django).

    Idêntico ao usuário padrão por enquanto. Existe desde o início do projeto
    porque trocar o modelo de usuário depois que o banco já tem dados é
    trabalhoso; com um modelo próprio, campos novos podem ser adicionados com
    uma migration comum.
    """

    class Meta:
        verbose_name = "usuário"
        verbose_name_plural = "usuários"

    def __str__(self) -> str:
        return self.username


class ModeloComDatas(models.Model):
    """Base abstrata: registra quando cada linha foi criada e atualizada."""

    criado_em = models.DateTimeField("criado em", auto_now_add=True)
    atualizado_em = models.DateTimeField("atualizado em", auto_now=True)

    class Meta:
        abstract = True
