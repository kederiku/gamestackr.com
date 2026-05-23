from rest_framework.routers import DefaultRouter

from .views import WatchSessionViewSet

app_name = "watch_history"

router = DefaultRouter()
router.register("me/watch-sessions", WatchSessionViewSet, basename="watch-session")

urlpatterns = router.urls
