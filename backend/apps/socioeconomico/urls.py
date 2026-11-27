from rest_framework.routers import DefaultRouter

from .views import PibViewSet, PopulacaoViewSet

router = DefaultRouter(trailing_slash=True)
router.include_root_view = False
router.register("populacao", PopulacaoViewSet, basename="populacao")
router.register("pib", PibViewSet, basename="pib")

urlpatterns = router.urls
