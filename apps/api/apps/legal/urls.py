from rest_framework.routers import DefaultRouter

from .views import LegalDocumentViewSet

app_name = "legal"

router = DefaultRouter()
router.register("legal", LegalDocumentViewSet, basename="legal")

urlpatterns = router.urls
