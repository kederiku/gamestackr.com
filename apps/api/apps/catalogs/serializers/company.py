"""Serializers studios/éditeurs (Company) et imbrication Game+rôle."""

from drf_spectacular.utils import extend_schema_serializer
from rest_framework import serializers

from ..models import (
    Company,
    CompanyEvent,
    CompanyExternalLink,
    CompanyLogoHistory,
    CompanyNameHistory,
    GameCompany,
)
from ._common import CountryMiniSerializer, _absolute


class CompanySerializer(serializers.ModelSerializer):
    """Forme liste — minimaliste + signal status + meta pour pages d'index.

    `games_count`, `country`, `founded_year` exposés en plus pour permettre
    à la page /studios de rendre des cards riches (logo + flag pays + année
    de fondation + nb de jeux) sans devoir refetch chaque studio en N+1.
    Toujours fin niveau payload : ~6 fields scalaires + 1 sous-objet pays
    (4 champs). Annotation `games_count` côté viewset (cf. `_TaxonomyViewSet
    .get_queryset`). Lecture seule — ce serializer ne sert que la list."""

    logo_url = serializers.SerializerMethodField()
    games_count = serializers.IntegerField(read_only=True)
    country = CountryMiniSerializer(read_only=True, allow_null=True)

    class Meta:
        model = Company
        fields = (
            "id",
            "name",
            "slug",
            "status",
            "logo_url",
            "country",
            "founded_year",
            "games_count",
        )

    def get_logo_url(self, obj: Company) -> str | None:
        request = self.context.get("request")
        return _absolute(request, obj.logo.url) if obj.logo else None


@extend_schema_serializer(component_name="CompanyMini")
class CompanyMiniSerializer(serializers.ModelSerializer):
    """Forme compacte (sans description / sans events) pour les imbrications :
    parent, children, related_company dans events. Inclut logo_url + status
    pour rendre les cards parent/children riches au front."""

    logo_url = serializers.SerializerMethodField()

    class Meta:
        model = Company
        fields = ("id", "name", "slug", "status", "logo_url")

    def get_logo_url(self, obj: Company) -> str | None:
        request = self.context.get("request")
        return _absolute(request, obj.logo.url) if obj.logo else None


@extend_schema_serializer(component_name="CompanyLogoHistory")
class CompanyLogoHistorySerializer(serializers.ModelSerializer):
    """Version historique du logo d'un studio. Expose image_url en absolu
    (cf. pattern logo_url / flag_url). Utilisé dans CompanyDetail
    (`logo_history` array) ET dans CompanyEvent (`logo_history` nested)
    pour le rendu visuel dans la timeline."""

    image_url = serializers.SerializerMethodField()

    class Meta:
        model = CompanyLogoHistory
        fields = ("id", "image_url", "valid_from_year", "valid_to_year", "comment")

    def get_image_url(self, obj: CompanyLogoHistory) -> str | None:
        request = self.context.get("request")
        return _absolute(request, obj.image.url) if obj.image else None


@extend_schema_serializer(component_name="CompanyEvent")
class CompanyEventSerializer(serializers.ModelSerializer):
    """Événement éditorial de la timeline. `related_company` nested en
    CompanyMini quand non-null (cf. ACQUIRED → l'acquéreur).
    `logo_history` nested quand kind=LOGO_CHANGED → rend un thumbnail
    dans la frise verticale côté front."""

    # allow_null=True : reflète bien dans le schema OpenAPI que le champ
    # peut être null (sinon openapi-typescript génère `CompanyMini` non
    # nullable et casse les checks `?.` côté front).
    related_company = CompanyMiniSerializer(read_only=True, allow_null=True)
    logo_history = CompanyLogoHistorySerializer(read_only=True, allow_null=True)

    class Meta:
        model = CompanyEvent
        fields = (
            "id",
            "year",
            "month",
            "kind",
            "title",
            "description",
            "related_company",
            "logo_history",
        )


@extend_schema_serializer(component_name="CompanyNameHistory")
class CompanyNameHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanyNameHistory
        fields = ("id", "name", "slug", "valid_from_year", "valid_to_year", "comment")


@extend_schema_serializer(component_name="CompanyExternalLink")
class CompanyExternalLinkSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanyExternalLink
        fields = ("id", "kind", "url")


class CompanyDetailSerializer(serializers.ModelSerializer):
    """Forme complète pour la fiche studio : country, dates, statut, parent +
    children, timeline d'events, anciens noms, liens externes, et 3 compteurs
    annotés (total / dev / pub) calculés dans CompanyViewSet.get_queryset."""

    # allow_null=True sur country + parent : ces FK sont nullable en DB
    # (Country sans seed ou studio indépendant). Sans cette annotation,
    # le schema OpenAPI ment et le typage TS est cassé.
    country = CountryMiniSerializer(read_only=True, allow_null=True)
    parent = CompanyMiniSerializer(read_only=True, allow_null=True)
    children = CompanyMiniSerializer(many=True, read_only=True)
    events = CompanyEventSerializer(many=True, read_only=True)
    name_history = CompanyNameHistorySerializer(many=True, read_only=True)
    logo_history = CompanyLogoHistorySerializer(many=True, read_only=True)
    external_links = CompanyExternalLinkSerializer(many=True, read_only=True)
    logo_url = serializers.SerializerMethodField()
    games_count = serializers.IntegerField(read_only=True)
    developed_count = serializers.IntegerField(read_only=True)
    published_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Company
        fields = (
            "id",
            "name",
            "slug",
            "description",
            "logo_url",
            "country",
            "founded_year",
            "closed_year",
            "status",
            "parent",
            "parent_relation",
            "children",
            "events",
            "name_history",
            "logo_history",
            "external_links",
            "games_count",
            "developed_count",
            "published_count",
        )

    def get_logo_url(self, obj: Company) -> str | None:
        request = self.context.get("request")
        return _absolute(request, obj.logo.url) if obj.logo else None


class GameCompanyNestedSerializer(serializers.ModelSerializer):
    """Imbrication Company+rôle pour la fiche Game (detail)."""

    company = CompanyMiniSerializer(read_only=True)

    class Meta:
        model = GameCompany
        fields = ("role", "company")
