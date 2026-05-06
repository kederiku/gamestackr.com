from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    AgeRatingViewSet,
    CompanyViewSet,
    ContentDescriptorViewSet,
    CountryViewSet,
    FranchiseViewSet,
    GameReleaseByBarcodeView,
    GameViewSet,
    GenreViewSet,
    PlatformViewSet,
    RegionGroupViewSet,
    TagViewSet,
)

app_name = "catalogs"

router = DefaultRouter()
router.register("games", GameViewSet, basename="game")
router.register("genres", GenreViewSet, basename="genre")
router.register("franchises", FranchiseViewSet, basename="franchise")
router.register("tags", TagViewSet, basename="tag")
router.register("companies", CompanyViewSet, basename="company")
router.register("platforms", PlatformViewSet, basename="platform")
router.register("age-ratings", AgeRatingViewSet, basename="age-rating")
router.register("content-descriptors", ContentDescriptorViewSet, basename="content-descriptor")
router.register("countries", CountryViewSet, basename="country")
router.register("region-groups", RegionGroupViewSet, basename="region-group")

urlpatterns = [
    path(
        "releases/by-barcode/<str:barcode>/",
        GameReleaseByBarcodeView.as_view(),
        name="release-by-barcode",
    ),
    *router.urls,
]
