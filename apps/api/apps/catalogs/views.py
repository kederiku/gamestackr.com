import re
from datetime import datetime

from django.db.models import (
    Count,
    Max,
    Min,
    Q,
    QuerySet,
)
from django.http import Http404, HttpResponseRedirect
from django.shortcuts import get_object_or_404
from django.utils.http import http_date
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import OpenApiResponse, extend_schema, inline_serializer
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from streaming.models import Playlist

from core.cache import cached_or_compute_with_lock

from .cache import (
    GAME_YEAR_RANGE_CACHE_KEY,
    GAME_YEAR_RANGE_TTL,
    ETagMixin,
    get_region_groups_by_hash,
)
from .filters import AgeRatingFilter, CompanyFilter, ContentDescriptorFilter, GameFilter
from .models import (
    AgeRating,
    Company,
    ContentDescriptor,
    Country,
    Franchise,
    Game,
    GameAgeRating,
    GameCompany,
    GameRelease,
    Genre,
    Platform,
    RegionGroup,
    Tag,
)
from .pagination import GameCursorPagination, TaxonomyPagination
from .serializers import (
    AgeRatingDetailSerializer,
    AgeRatingSerializer,
    CompanyDetailSerializer,
    CompanySerializer,
    ContentDescriptorSerializer,
    CountrySerializer,
    FranchiseDetailSerializer,
    FranchiseSerializer,
    GameDetailSerializer,
    GameListSerializer,
    GameReleaseByBarcodeSerializer,
    GenreDetailSerializer,
    GenreSerializer,
    PlatformDetailSerializer,
    PlatformSerializer,
    RegionGroupSerializer,
    TagDetailSerializer,
    TagSerializer,
)
from .services import CompanyService, GameService


class _ReadOnlySlugViewSet(
    ETagMixin,
    mixins.RetrieveModelMixin,
    mixins.ListModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = (AllowAny,)
    lookup_field = "slug"


class _TaxonomyViewSet(_ReadOnlySlugViewSet):
    """Genres / franchises / tags / companies / platforms / ratings / descriptors :
    peu de churn, cache long, page size large.

    Sous-classes peuvent définir `detail_serializer_class` pour exposer une
    forme enrichie sur l'action retrieve (description + games_count) — sert les
    pages hub `/<taxonomy>/<slug>` côté web. La list reste minimaliste pour
    économiser le payload sur les autocompletes / chips.
    """

    pagination_class = TaxonomyPagination
    cache_max_age = 300
    cache_swr = 3600
    # Override-able par sous-classe ; si None, retrieve utilise serializer_class.
    detail_serializer_class: type[serializers.Serializer] | None = None
    # Chemin jusqu'au modèle Game pour annoter `games_count`. Vide → pas d'annotation.
    games_relation: str = ""

    def get_serializer_class(self) -> type[serializers.Serializer]:
        if self.action == "retrieve" and self.detail_serializer_class is not None:
            return self.detail_serializer_class
        return self.serializer_class

    def get_queryset(self):
        qs = super().get_queryset()
        # Annotation `games_count` désormais aussi sur `list` (pas que
        # retrieve) — permet au front de filtrer les taxonomies "vides"
        # ou "trop maigres" (ex: home qui ne rend que les rows ≥ 10 jeux)
        # SANS faire N fetches par row pour vérifier. La list des
        # taxonomies est petite (28-94 entrées) → coût négligeable.
        # NB : CompanyViewSet override ce get_queryset → garde sa propre
        # logique de stats annotées pour le détail.
        if self.action in ("retrieve", "list") and self.games_relation:
            # Même sélection que /v1/games/ pour que le total corresponde à la grille.
            # Filtrer le Count préserve les taxonomies sans jeu visible.
            listed = GameService.list_queryset().values("pk")
            qs = qs.annotate(
                games_count=Count(
                    self.games_relation,
                    filter=Q(**{f"{self.games_relation}__in": listed}),
                    distinct=True,
                )
            )
            # L'annotation `Count` introduit un GROUP BY : Django considère alors
            # que le default ordering Meta ne s'applique plus (`queryset.ordered`
            # devient False), d'où l'UnorderedObjectListWarning de la pagination
            # DRF et un ordre de page non déterministe. On ré-applique l'ordering
            # du modèle explicitement.
            if qs.model._meta.ordering:
                qs = qs.order_by(*qs.model._meta.ordering)
        return qs


class GameViewSet(_ReadOnlySlugViewSet):
    queryset = Game.objects.all()
    filter_backends = (DjangoFilterBackend, SearchFilter, OrderingFilter)
    filterset_class = GameFilter
    # Recherche sur le nom + les noms alternatifs : taper « BG3 » trouve « Baldur's
    # Gate 3 » (via un ALIAS), taper « The Plucky Squire » trouve « Le Vaillant
    # Petit Page » (via le ORIGINAL). Le join JOIN potentiel sur alternative_names
    # crée des doublons quand plusieurs alias matchent — `filter_queryset()`
    # ci-dessous fait déjà `.distinct()` donc pas de surprise.
    # `description` volontairement EXCLU : LIKE '%term%' sur un TEXT plein = full
    # scan coûteux pour une pertinence quasi nulle (on cherche un jeu par son nom,
    # pas par un mot de son synopsis). Préalable au passage FULLTEXT (cf. roadmap).
    search_fields = ("name", "alternative_names__name")
    ordering_fields = ("name", "created_at", "updated_at", "first_release_year")
    ordering = ("-created_at", "-pk")
    pagination_class = GameCursorPagination

    # Filtres dynamiques → ETag varie sur la query string. Cache court : 60s.
    cache_max_age = 60
    etag_include_query = True
    throttle_scope = "search"

    def get_throttles(self):
        # Le throttle `search` (30/min) ne s'applique que quand le paramètre
        # `?search=` est présent dans la query : un browse simple sans
        # recherche tombe sous le user/anon throttle classique uniquement.
        # ScopedRateThrottle est dans DEFAULT_THROTTLE_CLASSES, donc on doit
        # le filtrer explicitement pour les requests sans search.
        throttles = super().get_throttles()
        request = getattr(self, "request", None)
        if not (request and request.query_params.get("search")):
            throttles = [t for t in throttles if not isinstance(t, ScopedRateThrottle)]
        return throttles

    def get_serializer_class(self) -> type[serializers.Serializer]:
        if self.action == "retrieve":
            return GameDetailSerializer
        return GameListSerializer

    def get_queryset(self) -> QuerySet[Game]:
        # La construction du queryset (prefetch adapté + annotations playlists)
        # vit dans GameService. La view route juste selon l'action.
        if self.action == "retrieve":
            return GameService.detail_queryset()
        return GameService.list_queryset()

    def get_serializer_context(self) -> dict:
        ctx = super().get_serializer_context()
        if self.action == "retrieve":
            ctx["_region_groups_by_pk"] = self._region_groups_for_instance()
        return ctx

    def _region_groups_for_instance(self) -> dict[int, RegionGroup]:
        """Précharge en UNE query les RegionGroup référencés par les releases
        de la fiche, pour que `get_matching_group` lise depuis ce dict plutôt
        que de faire 1 SELECT par group_pk (N+1 au retrieve multi-release).

        Les releases (et leur countries_hash) sont déjà prefetchées par
        GameService.detail_queryset() → l'itération est in-memory."""
        instance = self.get_object()  # mémoïsé par ETagMixin.get_object
        hashes = {
            r.countries_hash
            for r in instance.releases.all()
            if not r.is_worldwide and r.countries_hash
        }
        if not hashes:
            return {}
        groups_by_hash = get_region_groups_by_hash()
        pks = {pk for h, pk in groups_by_hash.items() if h in hashes}
        if not pks:
            return {}
        return {g.pk: g for g in RegionGroup.objects.filter(pk__in=pks)}

    def filter_queryset(self, queryset: QuerySet[Game]) -> QuerySet[Game]:
        # `.distinct()` indispensable dès qu'on combine plusieurs filtres M2M
        # (ex: ?genre=A&genre=B, ou ?tag=X&genre=A) : sans ça, les JOINs
        # produisent des doublons et faussent le count du paginator.
        return super().filter_queryset(queryset).distinct()

    @extend_schema(
        responses=OpenApiResponse(
            response=inline_serializer(
                name="GameYearRange",
                fields={
                    "min": serializers.IntegerField(allow_null=True),
                    "max": serializers.IntegerField(allow_null=True),
                },
            ),
            description="Bornes (min/max) de first_release_year du catalogue complet.",
        ),
    )
    @action(detail=False, methods=["get"], url_path="year-range")
    def year_range(self, request) -> Response:
        # Bornes dynamiques pour le filtre "année" du browse. On lit sur le
        # catalogue complet (pas le queryset filtré) : ce sont les bornes
        # globales que le slider doit exposer, indépendamment des autres
        # filtres déjà actifs.
        # Cache Redis 1h : les bornes ne changent qu'à l'ajout d'un jeu plus
        # ancien/récent. Browser cache 1h en plus → 1 query DB / 1h / process.
        # Invalidation explicite via signal post_save Game si une frontière bouge.
        # Verrou anti-stampede : après invalidation, un seul appelant recalcule le
        # Min/Max, les autres relisent le cache (cf. cached_or_compute_with_lock).
        bounds = cached_or_compute_with_lock(
            GAME_YEAR_RANGE_CACHE_KEY,
            GameService.year_range_bounds,
            ttl=GAME_YEAR_RANGE_TTL,
        )
        response = Response({"min": bounds["min"], "max": bounds["max"]})
        response["Cache-Control"] = "public, max-age=3600"
        return response

    def _compute_list_last_updated(self, queryset: QuerySet[Game]) -> datetime | None:
        # Le ETag liste doit changer si une relation imbriquée change (ajout/edition
        # d'une release ou d'un company). On prend le max sur la table principale
        # ET sur chaque table jointe restreinte aux jeux du queryset. Les Playlists
        # sont incluses car la création/suppression d'une playlist peut faire
        # apparaître ou disparaître un DLC orphelin de la liste.
        #
        # Le résultat est mis en cache (Redis) par le wrapper `_list_last_updated`
        # parent — TTL 60s. Donc en pratique cette méthode tourne au max 1×/minute
        # par variante de filtres.
        #
        # On passe le queryset directement (`game__in=queryset`) plutôt que de
        # matérialiser les pk en RAM Python — MariaDB optimise mieux la subquery
        # corrélée que les giants `IN (...id_list...)` sur 100K+ rows.
        # `.values("pk")` réduit le SELECT de la subquery au strict nécessaire.
        game_ids = queryset.values("pk")
        candidates = [
            super()._compute_list_last_updated(queryset),
            GameCompany.objects.filter(game__in=game_ids).aggregate(m=Max("updated_at"))["m"],
            GameRelease.objects.filter(game__in=game_ids).aggregate(m=Max("updated_at"))["m"],
            GameAgeRating.objects.filter(game__in=game_ids).aggregate(m=Max("updated_at"))["m"],
            Playlist.objects.filter(game__in=game_ids).aggregate(m=Max("updated_at"))["m"],
        ]
        return max((c for c in candidates if c is not None), default=None)

    def _instance_last_updated(self, instance: Game) -> datetime:
        # Toutes ces relations sont prefetchées par GameService.detail_queryset() :
        # on calcule le max in-memory plutôt que de relancer des aggregates DB.
        # On inclut les taxonomies imbriquées (genres/franchises/tags) en plus des
        # relations directes : sinon renommer un genre ne ferait pas bouger l'ETag
        # et un client recevrait un 304 servant l'ancien nom de genre.
        candidates: list[datetime] = [instance.updated_at]
        for related in (
            instance.companies.all(),
            instance.releases.all(),
            instance.age_ratings.all(),
            instance.genres.all(),
            instance.franchises.all(),
            instance.tags.all(),
        ):
            candidates.extend(r.updated_at for r in related)
        # Limite connue : un rename d'AgeRating ou de Platform (objets liés via
        # GameAgeRating / GameRelease, non prefetchés à plat ici) ne bouge pas
        # l'ETag — un éditeur peut purger via le bump `_CACHE_VERSION` si besoin.
        return max(candidates)


class GenreViewSet(_TaxonomyViewSet):
    queryset = Genre.objects.all()
    serializer_class = GenreSerializer
    detail_serializer_class = GenreDetailSerializer
    games_relation = "games"


class FranchiseViewSet(_TaxonomyViewSet):
    queryset = Franchise.objects.all()
    serializer_class = FranchiseSerializer
    detail_serializer_class = FranchiseDetailSerializer
    games_relation = "games"
    # Recherche globale (cf. GlobalSearch modal multi-entités) : `?search=`
    # icontains sur le nom. DjangoFilterBackend default ne fait pas de
    # search → on ajoute explicitement SearchFilter.
    filter_backends = (DjangoFilterBackend, SearchFilter)
    search_fields = ("name",)

    def get_queryset(self):
        # En plus de `games_count` (annoté par _TaxonomyViewSet), on annote
        # la portée temporelle de la franchise sur list ET retrieve : Min/Max
        # de `first_release_year` sur les jeux liés. Utilisé par la page
        # /franchises pour afficher « 1987 → 2024 » par franchise, et par
        # la fiche détail /franchises/<slug> pour les mêmes meta (sans
        # round-trip vers /v1/franchises/). Null si aucun jeu ne renseigne
        # l'année — le front gère le fallback.
        qs = super().get_queryset()
        if self.action in ("list", "retrieve"):
            qs = qs.annotate(
                first_release_year=Min("games__first_release_year"),
                last_release_year=Max("games__first_release_year"),
            )
        return qs


class TagViewSet(_TaxonomyViewSet):
    queryset = Tag.objects.all()
    serializer_class = TagSerializer
    detail_serializer_class = TagDetailSerializer
    games_relation = "games"


class _RedirectToCanonicalSlug(Exception):
    """Signal interne : un slug archivé a matché → redirect 302 vers le canonique.

    Capté par CompanyViewSet.dispatch pour transformer la 404 en HTTP 302
    sans dépendre d'un middleware (zéro coût hors `/v1/companies/`)."""

    def __init__(self, canonical_slug: str):
        self.canonical_slug = canonical_slug


class CompanyViewSet(_TaxonomyViewSet):
    serializer_class = CompanySerializer
    detail_serializer_class = CompanyDetailSerializer
    # `games` sur Company = related_name de la FK GameCompany.company → des doublons
    # possibles (un studio à plusieurs rôles sur le même jeu). On compte les jeux
    # distincts, pas les rôles. Sur retrieve, get_queryset surcharge cette
    # annotation avec 2 compteurs additionnels (developed / published).
    games_relation = "games__game"
    # Autocomplete browse : `/v1/companies/?search=from` → matche FromSoftware,
    # FromSoftware Inc, etc. SearchFilter de DRF fait du icontains par défaut.
    # Filterset : `?has_games=true` pour exclure les studios sans jeu (utilisé
    # par la page d'index /studios).
    filter_backends = (DjangoFilterBackend, SearchFilter)
    filterset_class = CompanyFilter
    search_fields = ("name",)

    def get_queryset(self):
        # Querysets enrichis (list = cards index /studios, retrieve = fiche
        # complète) construits par CompanyService. Les autres actions
        # (developed_games, games_decades…) résolvent via get_object() sur la
        # base non annotée.
        if self.action == "list":
            return CompanyService.list_queryset()
        if self.action == "retrieve":
            return CompanyService.detail_queryset()
        return Company.objects.all()

    def get_object(self):
        """Override : si le slug est introuvable directement mais matche un
        ancien slug archivé dans CompanyNameHistory, déclenche une redirection
        302 vers le slug canonique courant."""
        try:
            return super().get_object()
        except Http404 as err:
            slug = self.kwargs.get(self.lookup_field)
            canonical = CompanyService.resolve_archived_slug(slug)
            if canonical is not None:
                raise _RedirectToCanonicalSlug(canonical.slug) from err
            raise

    def dispatch(self, request, *args, **kwargs):
        try:
            return super().dispatch(request, *args, **kwargs)
        except _RedirectToCanonicalSlug as redirect:
            # `re.sub(/<old>/, /<new>/, count=1)` plutôt que str.replace :
            # `re.escape(old_slug)` neutralise les méta-caractères regex
            # (sécurité défensive si un slug contient un point ou autre),
            # et les `/.../` ancrent le matche pour éviter qu'un slug
            # contenu en préfixe d'un autre (ex: "old" matchant dans
            # "old-backup") soit remplacé par erreur.
            old_slug = kwargs.get(self.lookup_field, "")
            new_path = re.sub(
                rf"/{re.escape(old_slug)}/",
                f"/{redirect.canonical_slug}/",
                request.path,
                count=1,
            )
            qs = request.META.get("QUERY_STRING", "")
            return HttpResponseRedirect(f"{new_path}?{qs}" if qs else new_path)

    @extend_schema(
        responses={200: GameListSerializer(many=True)},
        description="Jeux développés par ce studio (role=DEVELOPER), paginés.",
    )
    # Pagination par défaut (PageNumberPagination, page_size=20) plutôt que
    # GameCursorPagination : le cursor a son propre ordering hardcodé
    # (-created_at) qui écrase le `?ordering=` runtime du queryset. Pour
    # 200 jeux max par studio (Sega), PageNumber suffit.
    @action(detail=True, methods=["get"], url_path="developed-games")
    def developed_games(self, request, slug: str | None = None) -> Response:
        return self._role_games(request, GameCompany.Role.DEVELOPER)

    @extend_schema(
        responses={200: GameListSerializer(many=True)},
        description="Jeux édités par ce studio (role=PUBLISHER), paginés.",
    )
    @action(detail=True, methods=["get"], url_path="published-games")
    def published_games(self, request, slug: str | None = None) -> Response:
        return self._role_games(request, GameCompany.Role.PUBLISHER)

    def _role_games(self, request, role: str) -> Response:
        """Liste paginée des jeux d'un studio filtrés par rôle (DEV / PUB).

        Bénéficie du redirect 302 via self.get_object() (résolution slug ou
        archived-slug). Supporte 3 query params :
        - `?ordering=` (whitelist : 4 options pour la toolbar studio)
        - `?decade=` (entier, ex: 2010 → jeux first_release_year ∈ [2010, 2020))
        - `?q=` (icontains sur Game.name — pas `?search=` pour éviter la
          collision avec le SearchFilter du viewset qui filtre sur Company)
        Default ordering : `-first_release_year, name` (newest first)."""
        company = self.get_object()
        # `?q=` plutôt que `?search=` : le viewset a SearchFilter dans
        # filter_backends qui intercepterait `?search=` au niveau de
        # get_object() (filtre les Company par name avant la résolution
        # du slug → 404 si pas de match). On évite la collision.
        decade_raw = request.query_params.get("decade")
        decade = int(decade_raw) if decade_raw and decade_raw.isdigit() else None
        qs = GameService.role_games_queryset(
            company,
            role,
            decade=decade,
            search=request.query_params.get("q", "").strip(),
            ordering=request.query_params.get("ordering"),
        )

        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = GameListSerializer(page, many=True, context={"request": request})
            return self.get_paginated_response(serializer.data)
        serializer = GameListSerializer(qs, many=True, context={"request": request})
        return Response(serializer.data)

    @extend_schema(
        responses={
            200: inline_serializer(
                name="CompanyGamesDecade",
                fields={
                    "decade": serializers.IntegerField(),
                    "role": serializers.CharField(),
                    "count": serializers.IntegerField(),
                },
                many=True,
            ),
        },
        description=(
            "Aggregations [{decade, role, count}] pour driver le groupage UI "
            "de la fiche studio (sections par décennie repliables). Une "
            "seule query GROUP BY — pas de fetch du contenu des jeux."
        ),
    )
    @action(detail=True, methods=["get"], url_path="games-decades", pagination_class=None)
    def games_decades(self, request, slug: str | None = None) -> Response:
        """Compteurs de jeux par (décennie × rôle) pour un studio.

        Le front l'utilise au mount pour rendre les sections décennies
        avec leur count, sans avoir à fetcher le contenu (qui est lazy
        chargé par section). Filtre les rows sans first_release_year
        (decade null) — affichés côté UI en section dédiée "Année
        inconnue" si nécessaire (fetch sans filtre `?decade=`).
        """
        company = self.get_object()
        rows = GameService.games_decades_rows(company)
        # Cast Python pour exposer un int propre (sans `.0` flottant) au front.
        return Response(
            [{"decade": int(r["decade"]), "role": r["role"], "count": r["count"]} for r in rows]
        )


class PlatformViewSet(_TaxonomyViewSet):
    queryset = Platform.objects.select_related("manufacturer").all()
    serializer_class = PlatformSerializer
    detail_serializer_class = PlatformDetailSerializer
    # Platform.games via release_set → on compte les jeux distincts qui ont
    # au moins une release sur cette plateforme.
    games_relation = "releases__game"


class AgeRatingViewSet(_TaxonomyViewSet):
    queryset = AgeRating.objects.all()
    serializer_class = AgeRatingSerializer
    detail_serializer_class = AgeRatingDetailSerializer
    # `games` pointe sur la table de jointure GameAgeRating.
    games_relation = "games__game"
    filter_backends = (DjangoFilterBackend,)
    filterset_class = AgeRatingFilter


class ContentDescriptorViewSet(_TaxonomyViewSet):
    queryset = ContentDescriptor.objects.all()
    serializer_class = ContentDescriptorSerializer
    filter_backends = (DjangoFilterBackend,)
    filterset_class = ContentDescriptorFilter


class CountryViewSet(_TaxonomyViewSet):
    """Lookup par code ISO (PL, DE, ...) — code = clé métier publique."""

    queryset = Country.objects.all()
    serializer_class = CountrySerializer
    lookup_field = "code"
    lookup_value_regex = "[A-Z]{2}"
    filter_backends = (DjangoFilterBackend,)
    filterset_fields = ("macro_region",)


class RegionGroupViewSet(_TaxonomyViewSet):
    """Liste des groupes de distribution (eu, dach, benelux, ...).

    Lookup par slug. Permet au frontend de construire un sélecteur 'rapide'
    pour le filtre browse ou pour apply-as-preset dans une UI d'admin custom.
    """

    queryset = RegionGroup.objects.prefetch_related("countries").all()
    serializer_class = RegionGroupSerializer


class GameReleaseByBarcodeView(APIView):
    """GET /v1/releases/by-barcode/{barcode}/ — résolution scan EAN/UPC.

    Cas d'usage mobile : l'app scanne un code-barre physique et reçoit
    directement la release + le jeu pour navigation immédiate. 404 si inconnu.

    Cache : 60s (les releases changent rarement après seed/import).
    """

    permission_classes = (AllowAny,)

    @extend_schema(
        responses={
            200: GameReleaseByBarcodeSerializer,
            404: OpenApiResponse(
                response=inline_serializer(
                    name="BarcodeNotFound", fields={"detail": serializers.CharField()}
                ),
                description="Code-barres inconnu ou jeu non publié.",
            ),
        }
    )
    def get(self, request, barcode: str) -> Response:
        release = get_object_or_404(
            GameRelease.objects.select_related("game", "platform__manufacturer")
            .prefetch_related("covers", "countries")
            # Cohérence visibilité : un jeu non publié ne doit pas être
            # résoluble par scan de code-barre.
            .filter(game__published_at__isnull=False),
            barcode=barcode,
        )
        serializer = GameReleaseByBarcodeSerializer(release, context={"request": request})
        response = Response(serializer.data)
        response["Cache-Control"] = "public, max-age=60"
        response["Last-Modified"] = http_date(release.updated_at.timestamp())
        return response
