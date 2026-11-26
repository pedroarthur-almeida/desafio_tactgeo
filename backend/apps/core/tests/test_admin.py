import pytest
from django.contrib import admin
from django.urls import reverse

from apps.core.admin import SomenteLeituraAdmin

MODELOS_DE_DADOS = [
    model
    for model, model_admin in admin.site._registry.items()
    if isinstance(model_admin, SomenteLeituraAdmin)
]


def test_todos_os_modelos_de_dados_estao_no_admin():
    nomes = {model.__name__ for model in MODELOS_DE_DADOS}
    assert {"Municipio", "IdebMunicipal", "CensoEscola", "PopulacaoMunicipio", "ExecucaoIngestao"} <= nomes


@pytest.mark.parametrize("model", MODELOS_DE_DADOS, ids=lambda m: m.__name__)
def test_listagem_do_admin_abre(admin_client, model):
    url = reverse(f"admin:{model._meta.app_label}_{model._meta.model_name}_changelist")
    assert admin_client.get(url).status_code == 200


@pytest.mark.parametrize("model", MODELOS_DE_DADOS, ids=lambda m: m.__name__)
def test_admin_nao_permite_criar_dados(admin_client, model):
    url = reverse(f"admin:{model._meta.app_label}_{model._meta.model_name}_add")
    assert admin_client.get(url).status_code == 403
