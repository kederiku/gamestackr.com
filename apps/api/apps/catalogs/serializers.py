from drf_spectacular.utils import extend_schema_field, extend_schema_serializer
from rest_framework import serializers

from .cache import get_region_groups_by_hash
from .image_processing import ASSET_VARIANT_FORMATS, variant_path
from .models import (
    AgeRating,
    Asset,
    Company,
    CompanyEvent,
    CompanyExternalLink,
    CompanyLogoHistory,
    CompanyNameHistory,
    ContentDescriptor,
    Country,
    Franchise,
    Game,
    GameAgeRating,
    GameAlternativeName,
    GameCompany,
    GameExternalLink,
    GameRelease,
    Genre,
    Platform,
    RatingOrganization,
    RegionGroup,
    ReleaseAsset,
    Tag,
    asset_storage,
)


def _absolute(request, url: str | None) -> str | None:
    if not url:
        return None
    return request.build_absolute_uri(url) if request else url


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


@extend_schema_serializer(component_name="CountryMini")
class CountryMiniSerializer(serializers.ModelSerializer):
    """Forme compacte de Country pour les imbrications (CompanyDetail).

    Inclut le flag_url construit en absolu (cohérent avec CountrySerializer
    parent), mais omet `macro_region` qui n'est pas utile dans le hero studio."""

    flag_url = serializers.SerializerMethodField()

    class Meta:
        model = Country
        fields = ("code", "name", "slug", "flag_url")

    def get_flag_url(self, obj: Country) -> str | None:
        request = self.context.get("request")
        return _absolute(request, obj.flag.url) if obj.flag else None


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


class PlatformSerializer(serializers.ModelSerializer):
    manufacturer = CompanyMiniSerializer(read_only=True)

    class Meta:
        model = Platform
        fields = ("id", "name", "slug", "abbreviation", "manufacturer", "release_year")


class PlatformDetailSerializer(serializers.ModelSerializer):
    """Detail pour la page hub `/platforms/<slug>` : ajoute le compteur."""

    manufacturer = CompanyMiniSerializer(read_only=True)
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


class _ImageAssetVariantsMixin:
    """Logique partagée : `variants` resolver depuis `obj.variants_available`.

    On lit la liste des largeurs disponibles dans le champ `variants_available`
    (JSONField populated par `_regenerate_derivatives`) au lieu de stat le
    storage à chaque render. Sur S3 / object storage, chaque `exists()` = HEAD
    HTTP (~10-50ms) et une page de 20 jeux × 3 assets × 2 formats × 3 widths
    = 360 HEAD calls = 3-18s par page. Lire un JSONField = 0 query DB
    additionnelle (le champ est sur la table déjà SELECTed).

    URLs préfixées via `request.build_absolute_uri` pour cohérence avec le champ
    `image` — un client mobile a besoin de l'origine, et un client web
    cross-origin pareil (api.* vs gamestackr.*).

    Mutualise le comportement entre AssetSerializer et ReleaseAssetSerializer.
    """

    def get_variants(self, obj) -> dict[str, dict[str, str]]:
        if not obj.image or not obj.width:
            return {fmt: {} for fmt in ASSET_VARIANT_FORMATS}

        request = self.context.get("request")

        def absolute(path: str) -> str:
            url = asset_storage.url(path)
            return request.build_absolute_uri(url) if request else url

        available = obj.variants_available or {}
        return {
            fmt: {
                str(w): absolute(variant_path(obj.image.name, w, fmt))
                for w in available.get(fmt, [])
            }
            for fmt in ASSET_VARIANT_FORMATS
        }


class AssetSerializer(_ImageAssetVariantsMixin, serializers.ModelSerializer):
    variants = serializers.SerializerMethodField()

    class Meta:
        model = Asset
        fields = (
            "id",
            "type",
            "image",
            "variants",
            "width",
            "height",
            "blurhash",
            "alt_text",
            "order",
        )


class ReleaseAssetSerializer(_ImageAssetVariantsMixin, serializers.ModelSerializer):
    variants = serializers.SerializerMethodField()

    class Meta:
        model = ReleaseAsset
        fields = (
            "id",
            "type",
            "image",
            "variants",
            "width",
            "height",
            "blurhash",
            "alt_text",
            "order",
        )


class GameCompanyNestedSerializer(serializers.ModelSerializer):
    """Imbrication Company+rôle pour la fiche Game (detail)."""

    company = CompanyMiniSerializer(read_only=True)

    class Meta:
        model = GameCompany
        fields = ("role", "company")


class GameReleaseNestedSerializer(serializers.ModelSerializer):
    """Forme imbriquée d'une GameRelease pour la fiche detail.

    Le champ `countries` retourne juste les codes ISO (ex: ["DE", "AT", "CH"])
    pour économiser le payload — le frontend résout vers l'objet Country complet
    (drapeau, nom) via `useCountries()` qui cache /v1/countries/.

    `matching_group` retourne le RegionGroup dont l'ensemble de countries
    correspond exactement à celui de la release (matching O(1) par countries_hash).
    Si présent ET avec un flag, le frontend affiche ce flag groupé au lieu des
    drapeaux pays individuels.
    """

    platform = PlatformMiniSerializer(read_only=True)
    covers = ReleaseAssetSerializer(many=True, read_only=True)
    countries = serializers.SerializerMethodField()
    matching_group = serializers.SerializerMethodField()

    class Meta:
        model = GameRelease
        fields = (
            "id",
            "platform",
            "is_worldwide",
            "countries",
            "matching_group",
            "edition",
            "release_date",
            "status",
            "barcode",
            "covers",
        )

    def get_countries(self, obj: GameRelease) -> list[str]:
        # Utilise le prefetch (`releases__countries` côté ViewSet). `values_list`
        # ferait une query par release → N+1 sur les fiches multi-release.
        return [c.code for c in obj.countries.all()]

    @extend_schema_field(RegionGroupMiniSerializer(allow_null=True))
    def get_matching_group(self, obj: GameRelease):
        """Résolution O(1) hash → group via cache Redis partagé (cf. cache.py).

        La map est cachée 1h et invalidée par signal sur RegionGroup. Pour la
        sérialisation : 1 query (fetch du group par pk, re-utilisé dans le
        contexte) au lieu de N par release.
        """
        if obj.is_worldwide or not obj.countries_hash:
            return None
        groups_by_hash = get_region_groups_by_hash()
        group_pk = groups_by_hash.get(obj.countries_hash)
        if not group_pk:
            return None
        # Cache local au context pour éviter 1 query par release pointant sur
        # le même group dans la même requête (cas typique : 5 releases EU sur
        # une fiche game → 1 fetch au lieu de 5).
        groups_in_context = self.context.setdefault("_region_groups_by_pk", {})
        group = groups_in_context.get(group_pk)
        if group is None:
            group = RegionGroup.objects.filter(pk=group_pk).first()
            if group is None:
                return None
            groups_in_context[group_pk] = group
        return RegionGroupMiniSerializer(group, context=self.context).data


class GameAgeRatingNestedSerializer(serializers.ModelSerializer):
    age_rating = AgeRatingSerializer(read_only=True)
    descriptors = ContentDescriptorSerializer(many=True, read_only=True)

    class Meta:
        model = GameAgeRating
        fields = ("age_rating", "descriptors")


class GameAlternativeNameSerializer(serializers.ModelSerializer):
    """Forme compacte pour la liste `alternative_names` du GameDetailSerializer.

    Utilisée par le frontend pour afficher le sous-titre H1 « aka <original> »
    et la section « À propos » qui liste tous les noms typés (localisés, alias,
    romanisations…)."""

    class Meta:
        model = GameAlternativeName
        fields = ("name", "kind", "language", "comment")


class GameMiniSerializer(serializers.ModelSerializer):
    """Forme compacte pour parent_game / children / included_games /
    part_of_collections.

    Expose `assets` pour permettre aux clients de rendre une `<GameCardGrid>`
    (image + nom) dans les sections "Jeux inclus" / "Aussi disponible dans"
    sans round-trip supplémentaire. On laisse l'AssetSerializer renvoyer
    tous les types (LIBRARY, HERO, LOGO…) : le composant frontend choisit
    selon son contexte (`GameCardGrid` portrait → LIBRARY, hero détail →
    HERO). Le prefetch sur les querysets retrieve évite le N+1.
    """

    assets = AssetSerializer(many=True, read_only=True)

    class Meta:
        model = Game
        fields = ("id", "name", "slug", "category", "assets")


class GameReleaseByBarcodeSerializer(serializers.ModelSerializer):
    """Réponse de /v1/releases/by-barcode/{barcode}/.

    Embarque la release complète (avec covers) ET le jeu sous forme detail
    abrégée pour permettre à un client mobile de scanner et naviguer directement.
    """

    platform = PlatformMiniSerializer(read_only=True)
    covers = serializers.SerializerMethodField()
    countries = serializers.SerializerMethodField()
    game = serializers.SerializerMethodField()

    class Meta:
        model = GameRelease
        fields = (
            "id",
            "platform",
            "is_worldwide",
            "countries",
            "edition",
            "release_date",
            "status",
            "barcode",
            "covers",
            "game",
        )

    def get_countries(self, obj: GameRelease) -> list[str]:
        # Cf. `GameReleaseNestedSerializer.get_countries` — bypass du prefetch
        # à éviter (1 query par appel sinon).
        return [c.code for c in obj.countries.all()]

    def get_covers(self, obj: GameRelease):
        return ReleaseAssetSerializer(obj.covers.all(), many=True, context=self.context).data

    def get_game(self, obj: GameRelease):
        # Forme detail abrégée pour la navigation post-scan : pas besoin de
        # tout l'objet GameDetail (companies, ratings, etc.) ici — le client
        # peut requêter /v1/games/{slug}/ pour ça.
        return {
            "id": obj.game.id,
            "name": obj.game.name,
            "slug": obj.game.slug,
            "category": obj.game.category,
            "first_release_year": obj.game.first_release_year,
        }


@extend_schema_serializer(component_name="Game")
class GameListSerializer(serializers.ModelSerializer):
    """Forme allégée pour /v1/games/ (browse / cartes).

    On garde les genres complets (le frontend en a besoin pour les chips) et on
    aplatit les plateformes en abréviations pour économiser le payload.
    """

    genres = GenreSerializer(many=True, read_only=True)
    assets = AssetSerializer(many=True, read_only=True)
    platforms = serializers.SerializerMethodField()
    primary_age_rating = serializers.SerializerMethodField()

    class Meta:
        model = Game
        fields = (
            "id",
            "name",
            "slug",
            "category",
            "status",
            "first_release_year",
            "genres",
            "assets",
            "platforms",
            "primary_age_rating",
            "created_at",
            "updated_at",
        )

    def get_platforms(self, obj: Game) -> list[str]:
        # Liste dédupliquée d'abréviations dans l'ordre alphabétique. On itère
        # `obj.releases.all()` (déjà prefetché côté view) pour éviter une N+1.
        seen: dict[str, str] = {}
        for release in obj.releases.all():
            abbrev = release.platform.abbreviation or release.platform.name
            seen.setdefault(release.platform_id, abbrev)
        return sorted(seen.values())

    @extend_schema_field(
        # Schéma OpenAPI manuel : on doit pouvoir retourner null si aucun
        # rating n'est attaché, et `inline_serializer` de drf-spectacular ne
        # propage pas `allow_null` au niveau de l'objet wrapper (seulement
        # ses champs). On définit le shape à la main pour avoir un type front
        # `PrimaryAgeRating | null` qui matche la réalité runtime.
        {
            "type": "object",
            "nullable": True,
            "required": ["label", "image"],
            "properties": {
                "label": {"type": "string"},
                "image": {"type": "string", "format": "uri", "nullable": True},
            },
        },
    )
    def get_primary_age_rating(self, obj: Game) -> dict[str, str | None] | None:
        # Forme compacte du 1er rating attaché — `{label, image}` où :
        # - `label` = "PEGI 18", "ESRB M", "USK 16"… (code organism + code rating)
        # - `image` = URL absolue de l'icône officielle si présente, sinon null
        # Le frontend préfère afficher l'icône quand dispo, fallback sur le
        # label texte. Évite de fetcher le GameDetail juste pour ce chip meta.
        # `obj.age_ratings.all()` est itéré depuis le prefetch — pas de query.
        # Si plusieurs orgs ont classé le jeu (PEGI + ESRB + USK…), on prend le
        # 1er dans l'ordre du Meta.ordering du modèle GameAgeRating
        # (`age_rating__organization`).
        for game_rating in obj.age_ratings.all():
            rating = game_rating.age_rating
            request = self.context.get("request")
            return {
                "label": f"{rating.organization.code} {rating.code}",
                "image": _absolute(request, rating.image.url) if rating.image else None,
            }
        return None


class GameExternalLinkSerializer(serializers.ModelSerializer):
    """Lien externe d'un jeu (Steam, Epic, Wikipedia, IGDB...). Optionnel —
    un jeu peut avoir 0 ou plusieurs liens. Le frontend liste ces liens dans
    la sidebar méta de la fiche jeu avec une icône par `kind`."""

    class Meta:
        model = GameExternalLink
        fields = ("id", "kind", "url")


class GameDetailSerializer(serializers.ModelSerializer):
    """Forme complète pour /v1/games/{slug}/."""

    genres = GenreSerializer(many=True, read_only=True)
    franchises = FranchiseSerializer(many=True, read_only=True)
    tags = TagSerializer(many=True, read_only=True)
    assets = AssetSerializer(many=True, read_only=True)
    companies = GameCompanyNestedSerializer(many=True, read_only=True)
    releases = GameReleaseNestedSerializer(many=True, read_only=True)
    age_ratings = GameAgeRatingNestedSerializer(many=True, read_only=True)
    parent_game = GameMiniSerializer(read_only=True)
    children = GameMiniSerializer(many=True, read_only=True)
    included_games = GameMiniSerializer(many=True, read_only=True)
    part_of_collections = GameMiniSerializer(many=True, read_only=True)
    alternative_names = GameAlternativeNameSerializer(many=True, read_only=True)
    external_links = GameExternalLinkSerializer(many=True, read_only=True)
    # Annoté côté view (Count("playlists", distinct=True)). Permet au
    # frontend de masquer le tab Playlists d'une collection sans playlist
    # propre sans round-trip supplémentaire.
    playlists_count = serializers.IntegerField(read_only=True)
    # Annoté côté view (Subquery Sum sur les videos des playlists visibles).
    # Permet au frontend d'afficher une durée totale/moyenne dans la meta line
    # du hero sans avoir à fetch les playlists complètes. None si pas de
    # playlists visibles attachées.
    total_playlists_duration_seconds = serializers.IntegerField(
        read_only=True,
        allow_null=True,
    )

    class Meta:
        model = Game
        fields = (
            "id",
            "name",
            "slug",
            "description",
            "category",
            "status",
            "first_release_year",
            "genres",
            "franchises",
            "tags",
            "assets",
            "companies",
            "releases",
            "age_ratings",
            "parent_game",
            "children",
            "included_games",
            "part_of_collections",
            "alternative_names",
            "external_links",
            "playlists_count",
            "total_playlists_duration_seconds",
            "created_at",
            "updated_at",
        )
