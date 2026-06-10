"""Serializers Game : assets, releases, list/detail, barcode."""

from drf_spectacular.utils import extend_schema_field, extend_schema_serializer
from rest_framework import serializers

from ..cache import get_region_groups_by_hash
from ..models import (
    Asset,
    Game,
    GameAgeRating,
    GameAlternativeName,
    GameExternalLink,
    GameRelease,
    RegionGroup,
    ReleaseAsset,
)
from ._common import _absolute, _ImageAssetVariantsMixin
from .company import GameCompanyNestedSerializer
from .taxonomy import (
    AgeRatingSerializer,
    ContentDescriptorSerializer,
    FranchiseSerializer,
    GenreSerializer,
    PlatformMiniSerializer,
    RegionGroupMiniSerializer,
    TagSerializer,
)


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

        La map {hash → pk} est cachée 1h et invalidée par signal sur RegionGroup.
        Les RegionGroup eux-mêmes sont préchargés en UNE query par la vue
        (GameViewSet.get_serializer_context → `_region_groups_by_pk`), donc 0
        query ici. Fallback DB par pk si la clé context est absente (serializer
        utilisé hors GameViewSet) — mémoïsé dans le context pour rester O(1).
        """
        if obj.is_worldwide or not obj.countries_hash:
            return None
        groups_by_hash = get_region_groups_by_hash()
        group_pk = groups_by_hash.get(obj.countries_hash)
        if not group_pk:
            return None
        # Dict {pk: RegionGroup} préchargé par la vue. Fallback : 1 fetch par pk
        # mémoïsé dans le context (cas serializer utilisé hors GameViewSet).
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


# Relations à prefetch pour rendre un Game via GameListSerializer SANS N+1.
# Co-localisé avec le serializer = source de vérité unique : tout queryset rendu
# par GameListSerializer (browse, favoris, playlists, trending, jeux d'un creator
# ou d'un studio) doit prefetch exactement ces relations. Mapping champ → relation :
#   - genres / assets                        → nested serializers (chips + image)
#   - releases__platform                     → get_platforms (abréviations dédupliquées)
#   - age_ratings__age_rating__organization  → get_primary_age_rating ({label, image})
# Ajouter un champ à relation au GameListSerializer ⇒ l'ajouter ICI (et nulle part
# ailleurs). Cf. game_list_prefetch() pour les consommateurs via une FK `game`.
GAME_LIST_PREFETCH: tuple[str, ...] = (
    "genres",
    "assets",
    "releases__platform",
    "age_ratings__age_rating__organization",
)


def game_list_prefetch(prefix: str = "") -> tuple[str, ...]:
    """Relations GAME_LIST_PREFETCH, optionnellement préfixées.

    `prefix` sert quand le Game est atteint via une FK (Playlist.game,
    Favorite.game, WatchSession…) : `game_list_prefetch("game")` →
    `("game__genres", "game__assets", …)`. Sans préfixe, renvoie
    `GAME_LIST_PREFETCH` tel quel.
    """
    if not prefix:
        return GAME_LIST_PREFETCH
    return tuple(f"{prefix}__{rel}" for rel in GAME_LIST_PREFETCH)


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
    # allow_null : Game.parent_game est null=True (la plupart des jeux ne sont
    # ni DLC ni remake). Le schéma doit le déclarer nullable pour coller à la
    # réponse réelle (parent_game: null).
    parent_game = GameMiniSerializer(read_only=True, allow_null=True)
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
