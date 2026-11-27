from rest_framework.routers import DefaultRouter

from .views import MunicipioViewSet, RegiaoViewSet, UFViewSet

router = DefaultRouter(trailing_slash=True)
router.include_root_view = False
router.register("regioes", RegiaoViewSet, basename="regiao")
router.register("ufs", UFViewSet, basename="uf")
router.register("municipios", MunicipioViewSet, basename="municipio")

urlpatterns = router.urls
