"""Consultas de leitura dos territórios usadas pela API."""

from django.core.cache import cache

from apps.ingestao.versao import chave_versionada

from .models import ContornoMunicipio


def contornos_geojson(sigla_uf: str | None = None) -> dict:
    """
    FeatureCollection com o contorno dos municípios (de uma UF ou do Brasil).

    Cada feature leva o código e o nome do município; o dashboard liga as
    cores do mapa aos indicadores pelo código. O resultado fica em cache, com a chave presa à versão dos dados
    (ver apps/ingestao/versao.py).
    """
    chave = chave_versionada(f"contornos:{(sigla_uf or 'BR').upper()}")
    if (dados := cache.get(chave)) is not None:
        return dados

    consulta = ContornoMunicipio.objects.select_related("municipio__uf").order_by("municipio_id")
    if sigla_uf:
        consulta = consulta.filter(municipio__uf__sigla=sigla_uf.upper())
    dados = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "id": contorno.municipio_id,
                "properties": {
                    "codigo": contorno.municipio_id,
                    "nome": contorno.municipio.nome,
                    "uf": contorno.municipio.uf.sigla,
                },
                "geometry": contorno.geometria,
            }
            for contorno in consulta
        ],
    }
    cache.set(chave, dados)
    return dados
