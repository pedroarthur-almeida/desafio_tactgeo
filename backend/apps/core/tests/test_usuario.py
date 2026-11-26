import pytest
from django.contrib.auth import get_user_model

from apps.core.models import Usuario


def test_projeto_usa_o_modelo_de_usuario_proprio():
    assert get_user_model() is Usuario


@pytest.mark.django_db
def test_cria_usuario_com_senha_criptografada():
    usuario = Usuario.objects.create_user(username="analista", password="senha-de-teste-longa")

    assert usuario.check_password("senha-de-teste-longa")
    assert usuario.password != "senha-de-teste-longa"
    assert str(usuario) == "analista"
