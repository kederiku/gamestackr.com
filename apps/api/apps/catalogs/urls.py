from rest_framework.routers import DefaultRouter

from .views import FranchiseViewSet, GameViewSet, GenreViewSet, TagViewSet

app_name = "catalogs"

router = DefaultRouter()
router.register("games", GameViewSet, basename="game")
router.register("genres", GenreViewSet, basename="genre")
router.register("franchises", FranchiseViewSet, basename="franchise")
router.register("tags", TagViewSet, basename="tag")

urlpatterns = router.urls
