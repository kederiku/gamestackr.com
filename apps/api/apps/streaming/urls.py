from rest_framework.routers import DefaultRouter

from .views import CreatorViewSet, PlaylistViewSet

app_name = "streaming"

router = DefaultRouter()
router.register("creators", CreatorViewSet, basename="creator")
router.register("playlists", PlaylistViewSet, basename="playlist")

urlpatterns = router.urls
