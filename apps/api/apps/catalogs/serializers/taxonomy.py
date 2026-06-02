"""Serializers des taxonomies : genres, franchises, tags, pays, plateformes,
ratings, region groups."""

from rest_framework import serializers

from ..models import (
    AgeRating,
    ContentDescriptor,
    Country,
    Franchise,
    Genre,
    Platform,
    RatingOrganization,
    RegionGroup,
    Tag,
)
from ._common import _absolute
from .company import CompanyMiniSerializer


# Les serializers list-only des taxonomies exposent maintenant aussi
# `games_count` (annoté côté viewset). Permet au frontend (notamment
# la home) de filtrer les taxonomies trop maigres SANS faire N fetches
# par row pour les valider. La forme detail (`*DetailSerializer`)
# ajoute `description` pour les pages hub `/genres/<slug>`, etc.
class GenreSerializer(serializers.ModelSerializer):
    games_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Genre
        fields = ("id", "name", "slug", "games_count")


class GenreDetailSerializer(serializers.ModelSerializer):
    games_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Genre
        fields = ("id", "name", "slug", "description", "games_count")


class FranchiseSerializer(serializers.ModelSerializer):
    """Forme liste — minimaliste + meta de portée temporelle pour pages d'index.

    `first_release_year` / `last_release_year` annotés côté viewset (Min/Max
    sur `games__first_release_year`) pour permettre à /franchises de rendre
    une frise « 1987 → 2024 » par franchise sans refetch en N+1. Null si
    aucun jeu n'a d'année renseignée."""

    games_count = serializers.IntegerField(read_only=True)
    first_release_year = serializers.IntegerField(read_only=True, allow_null=True)
    last_release_year = serializers.IntegerField(read_only=True, allow_null=True)

    class Meta:
        model = Franchise
        fields = (
            "id",
            "name",
            "slug",
            "games_count",
            "first_release_year",
            "last_release_year",
        )


class FranchiseDetailSerializer(serializers.ModelSerializer):
    games_count = serializers.IntegerField(read_only=True)
    # Annotations identiques au list serializer pour permettre au frontend
    # de rendre la frise temporelle « 1987 → 2024 » directement sur la
    # fiche détail sans round-trip vers /v1/franchises/. Null si aucun
    # jeu ne renseigne l'année — le front gère le fallback gracieusement.
    first_release_year = serializers.IntegerField(read_only=True, allow_null=True)
    last_release_year = serializers.IntegerField(read_only=True, allow_null=True)

    class Meta:
        model = Franchise
        fields = (
            "id",
            "name",
            "slug",
            "description",
            "games_count",
            "first_release_year",
            "last_release_year",
        )


class TagSerializer(serializers.ModelSerializer):
    games_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Tag
        fields = ("id", "name", "slug", "games_count")


class TagDetailSerializer(serializers.ModelSerializer):
    games_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Tag
        fields = ("id", "name", "slug", "description", "games_count")


class PlatformSerializer(serializers.ModelSerializer):
    # allow_null : Platform.manufacturer est un FK SET_NULL (null=True). L'API
    # renvoie null pour une plateforme sans constructeur — le schéma doit donc
    # le déclarer nullable, sinon le type TS généré ment au consommateur.
    manufacturer = CompanyMiniSerializer(read_only=True, allow_null=True)

    class Meta:
        model = Platform
        fields = ("id", "name", "slug", "abbreviation", "manufacturer", "release_year")


class PlatformDetailSerializer(serializers.ModelSerializer):
    """Detail pour la page hub `/platforms/<slug>` : ajoute le compteur."""

    # allow_null : Platform.manufacturer est un FK SET_NULL (null=True). L'API
    # renvoie null pour une plateforme sans constructeur — le schéma doit donc
    # le déclarer nullable, sinon le type TS généré ment au consommateur.
    manufacturer = CompanyMiniSerializer(read_only=True, allow_null=True)
    games_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Platform
        fields = (
            "id",
            "name",
            "slug",
            "abbreviation",
            "manufacturer",
            "release_year",
            "games_count",
        )


class PlatformMiniSerializer(serializers.ModelSerializer):
    class Meta:
        model = Platform
        fields = ("id", "name", "slug", "abbreviation")


class RatingOrganizationMiniSerializer(serializers.ModelSerializer):
    """Forme compacte de l'organisme (PEGI, ESRB...) imbriquée dans
    AgeRating / ContentDescriptor. Le frontend lit `r.organization.code`
    pour les badges courts et `.name` pour les tooltips."""

    class Meta:
        model = RatingOrganization
        fields = ("id", "code", "name", "slug")


class RatingOrganizationSerializer(serializers.ModelSerializer):
    """Forme complète exposée sur `/v1/rating-organizations/` pour l'admin
    et les futures pages d'index."""

    class Meta:
        model = RatingOrganization
        fields = ("id", "code", "name", "slug", "description", "website_url")


class AgeRatingSerializer(serializers.ModelSerializer):
    image = serializers.SerializerMethodField()
    organization = RatingOrganizationMiniSerializer(read_only=True)

    class Meta:
        model = AgeRating
        fields = ("id", "organization", "code", "label", "slug", "image")

    def get_image(self, obj: AgeRating) -> str | None:
        request = self.context.get("request")
        return _absolute(request, obj.image.url) if obj.image else None


class AgeRatingDetailSerializer(serializers.ModelSerializer):
    """Forme detail pour la page hub `/age-ratings/<slug>` : ajoute description
    + games_count par rapport à la list. Cf. pattern Genre/Franchise/etc."""

    image = serializers.SerializerMethodField()
    organization = RatingOrganizationMiniSerializer(read_only=True)
    games_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = AgeRating
        fields = (
            "id",
            "organization",
            "code",
            "label",
            "slug",
            "description",
            "image",
            "games_count",
        )

    def get_image(self, obj: AgeRating) -> str | None:
        request = self.context.get("request")
        return _absolute(request, obj.image.url) if obj.image else None


class ContentDescriptorSerializer(serializers.ModelSerializer):
    image = serializers.SerializerMethodField()
    organization = RatingOrganizationMiniSerializer(read_only=True)

    class Meta:
        model = ContentDescriptor
        fields = ("id", "organization", "code", "label", "slug", "description", "image")

    def get_image(self, obj: ContentDescriptor) -> str | None:
        request = self.context.get("request")
        return _absolute(request, obj.image.url) if obj.image else None


class CountrySerializer(serializers.ModelSerializer):
    flag = serializers.SerializerMethodField()

    class Meta:
        model = Country
        fields = ("code", "name", "slug", "macro_region", "flag")

    def get_flag(self, obj: Country) -> str | None:
        request = self.context.get("request")
        return _absolute(request, obj.flag.url) if obj.flag else None


class RegionGroupSerializer(serializers.ModelSerializer):
    flag = serializers.SerializerMethodField()
    countries = serializers.SerializerMethodField()

    class Meta:
        model = RegionGroup
        fields = ("slug", "name", "flag", "countries")

    def get_flag(self, obj: RegionGroup) -> str | None:
        request = self.context.get("request")
        return _absolute(request, obj.flag.url) if obj.flag else None

    def get_countries(self, obj: RegionGroup) -> list[str]:
        # `obj.countries.all()` utilise le prefetch (RegionGroupViewSet le fait
        # côté queryset). `values_list()` forcerait au contraire une nouvelle
        # query par RegionGroup → N+1.
        return [c.code for c in obj.countries.all()]


class RegionGroupMiniSerializer(serializers.ModelSerializer):
    """Forme compacte pour l'imbrication `matching_group` dans GameReleaseNested.
    Pas de countries (le frontend les a déjà via `release.countries`)."""

    flag = serializers.SerializerMethodField()

    class Meta:
        model = RegionGroup
        fields = ("slug", "name", "flag")

    def get_flag(self, obj: RegionGroup) -> str | None:
        request = self.context.get("request")
        return _absolute(request, obj.flag.url) if obj.flag else None
