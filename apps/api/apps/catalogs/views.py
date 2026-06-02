import re
from datetime import datetime

from django.db import models
from django.db.models import (
    Count,
    IntegerField,
    Max,
    Min,
    OuterRef,
    Prefetch,
    Q,
    QuerySet,
    Subquery,
    Sum,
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

from .cache import (
    GAME_YEAR_RANGE_CACHE_KEY,
    GAME_YEAR_RANGE_TTL,
    ETagMixin,
    _safe_cache_get,
    _safe_cache_set,
)
from .filters import AgeRatingFilter, CompanyFilter, ContentDescriptorFilter, GameFilter
from .models import (
    AgeRating,
    Company,
    CompanyEvent,
    CompanyNameHistory,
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
    # Lookup M2M reverse name pour annoter `games_count` sur retrieve. Genre →
    # `games`, Tag → `games`, Company → `games` (via GameCompany), etc.
    # On laisse vide → pas d'annotation.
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
            qs = qs.annotate(games_count=Count(self.games_relation, distinct=True))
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
    # Recherche étendue aux noms alternatifs : taper « BG3 » trouve « Baldur's
    # Gate 3 » (via un ALIAS), taper « The Plucky Squire » trouve « Le Vaillant
    # Petit Page » (via le ORIGINAL). Le join JOIN potentiel sur alternative_names
    # crée des doublons quand plusieurs alias matchent — `filter_queryset()`
    # ci-dessous fait déjà `.distinct()` donc pas de surprise.
    search_fields = ("name", "description", "alternative_names__name")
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
        # On adapte le prefetch au cas d'usage : la liste n'a pas besoin de
        # franchises/tags/companies/age_ratings (pas exposés par GameListSerializer).
        if self.action == "retrieve":
            # Subquery : total des durations videos pour les playlists visibles
            # du jeu (group by game). Passe par un sous-requête plutôt qu'un
            # annotate avec JOIN direct sur `playlists__videos__duration_seconds`
            # pour éviter le produit cartésien avec les autres annotates
            # (notamment `playlists_count` distinct=True) — JOIN multiples
            # gonflent les compteurs et faussent les sommes.
            playlist_total_duration_subquery = (
                Playlist.objects.filter(game_id=OuterRef("pk"), is_visible=True)
                .values("game_id")
                .annotate(total=Sum("videos__duration_seconds"))
                .values("total")
            )
            return (
                Game.objects.select_related("parent_game")
                .prefetch_related(
                    "genres",
                    "franchises",
                    "tags",
                    "assets",
                    # `children` / `included_games` / `part_of_collections`
                    # passent par GameMiniSerializer qui lit `assets` (filtré
                    # HERO). On prefetch les assets de ces relations sinon
                    # chaque card relancerait une query.
                    "children__assets",
                    "parent_game__assets",
                    "included_games__assets",
                    "part_of_collections__assets",
                    "companies__company",
                    "releases__platform__manufacturer",
                    "releases__countries",
                    "releases__covers",
                    "age_ratings__age_rating",
                    "age_ratings__descriptors",
                    # Liste des noms alternatifs (original, traductions, alias…)
                    # pour le sous-titre H1 et la section « À propos ».
                    "alternative_names",
                    # Liens externes (Steam/Epic/Wikipedia/IGDB...) optionnels
                    # rendus dans la sidebar méta de la fiche jeu.
                    "external_links",
                )
                # Compte les playlists VISIBLES uniquement (cohérence avec le
                # filtrage côté PlaylistViewSet qui masque les is_visible=False).
                # Sinon le badge UI « 5 playlists » serait incohérent avec ce
                # qui s'affiche réellement dans le tab Playlists.
                .annotate(
                    playlists_count=Count(
                        "playlists", filter=Q(playlists__is_visible=True), distinct=True
                    ),
                    # Total cumulé des durations videos des playlists visibles.
                    # `None` si aucune playlist visible (le front fallback à ne
                    # rien afficher dans la meta line du hero).
                    total_playlists_duration_seconds=Subquery(
                        playlist_total_duration_subquery,
                        output_field=IntegerField(),
                    ),
                )
            )
        # Liste : on cache les non-MAIN_GAME orphelins (= DLC/expansion/remake
        # sans aucune playlist VISIBLE). Sur les listes home et browse, ces
        # "items secondaires" sans contenu créateur visible ne sont pas
        # pertinents pour la découverte. Les COLLECTION sont des produits
        # commerciaux notables qu'on garde visibles même sans playlist propre.
        # La fiche détail (action retrieve) reste accessible directement par
        # slug pour les autres catégories.
        return (
            Game.objects.filter(
                Q(category__in=(Game.Category.MAIN_GAME, Game.Category.COLLECTION))
                | Q(playlists__is_visible=True)
            )
            .prefetch_related(
                "genres",
                "assets",
                "releases__platform",
                # `primary_age_rating` (SerializerMethodField) lit le 1er
                # AgeRating attaché. Sans ce prefetch, chaque card déclencherait
                # 2 queries (age_ratings + age_rating + organization) → N+1
                # massif sur les listes (20+ cards / page).
                "age_ratings__age_rating__organization",
            )
            .distinct()
        )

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
        bounds = _safe_cache_get(GAME_YEAR_RANGE_CACHE_KEY)
        if bounds is None:
            bounds = Game.objects.aggregate(
                min=Min("first_release_year"), max=Max("first_release_year")
            )
            _safe_cache_set(GAME_YEAR_RANGE_CACHE_KEY, bounds, timeout=GAME_YEAR_RANGE_TTL)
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
        # Les 3 relations sont prefetchées par get_queryset() retrieve action :
        # on calcule le max in-memory plutôt que de relancer 3 aggregates DB.
        candidates: list[datetime] = [instance.updated_at]
        for related in (
            instance.companies.all(),
            instance.releases.all(),
            instance.age_ratings.all(),
        ):
            candidates.extend(r.updated_at for r in related)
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
        # Liste : on enrichit légèrement (games_count + country) pour servir
        # la page d'index /studios (cards riches avec logo + flag + count)
        # sans casser la perf de l'autocomplete (le select_related country
        # ajoute juste 1 JOIN, et l'annotation games_count est en sous-query).
        qs = Company.objects.all()
        if self.action == "list":
            # `.order_by("name")` explicite : l'annotation Count → GROUP BY fait
            # perdre le default ordering Meta du point de vue de la pagination DRF
            # (cf. _TaxonomyViewSet.get_queryset). Ordre déterministe garanti.
            qs = (
                qs.select_related("country")
                .annotate(games_count=Count("games__game", distinct=True))
                .order_by("name")
            )
        if self.action == "retrieve":
            # 1 jointure unique (`games` via GameCompany) → annotation directe
            # Count(filter=) suffit (pas de Subquery). distinct=True règle les
            # doublons (un studio dev+pub du même jeu compte 1× dans games_count).
            qs = (
                qs.select_related("country", "parent")
                .prefetch_related(
                    "children",
                    # Events : on prefetch leurs FK related_company + logo_history
                    # via select_related sur le queryset prefetch — sinon N+1
                    # sur le rendu nested CompanyMini / CompanyLogoHistory.
                    Prefetch(
                        "events",
                        queryset=CompanyEvent.objects.select_related(
                            "related_company", "logo_history"
                        ),
                    ),
                    "name_history",
                    "logo_history",
                    "external_links",
                )
                .annotate(
                    games_count=Count("games__game", distinct=True),
                    developed_count=Count(
                        "games", filter=Q(games__role="DEVELOPER"), distinct=True
                    ),
                    published_count=Count(
                        "games", filter=Q(games__role="PUBLISHER"), distinct=True
                    ),
                )
            )
        return qs

    def get_object(self):
        """Override : si le slug est introuvable directement mais matche un
        ancien slug archivé dans CompanyNameHistory, déclenche une redirection
        302 vers le slug canonique courant."""
        try:
            return super().get_object()
        except Http404 as err:
            slug = self.kwargs.get(self.lookup_field)
            archived = (
                CompanyNameHistory.objects.filter(slug=slug).select_related("company").first()
            )
            if archived is not None:
                raise _RedirectToCanonicalSlug(archived.company.slug) from err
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

    # Ordering whitelist : on n'expose pas le pleines puissance du
    # `?ordering=` de DRF — on liste juste les options utilisées par la
    # toolbar studio. Évite qu'un client trie sur un champ random qui
    # casserait la cursor pagination.
    _ROLE_GAMES_ORDERING_WHITELIST = frozenset(
        ("-first_release_year", "first_release_year", "name", "-name")
    )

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
        qs = Game.objects.filter(companies__company=company, companies__role=role).distinct()

        decade_raw = request.query_params.get("decade")
        if decade_raw and decade_raw.isdigit():
            d = int(decade_raw)
            qs = qs.filter(first_release_year__gte=d, first_release_year__lt=d + 10)

        # `?q=` plutôt que `?search=` : le viewset a SearchFilter dans
        # filter_backends qui intercepterait `?search=` au niveau de
        # get_object() (filtre les Company par name avant la résolution
        # du slug → 404 si pas de match). On évite la collision.
        search = request.query_params.get("q", "").strip()
        if search:
            qs = qs.filter(name__icontains=search)

        ordering = request.query_params.get("ordering")
        if ordering not in self._ROLE_GAMES_ORDERING_WHITELIST:
            ordering = "-first_release_year"
        # Tie-breaker `name` (puis `id`) pour stabilité de la cursor pagination
        # quand le champ ordering principal n'est pas unique (year peut être
        # null ou partagé entre N jeux).
        qs = qs.order_by(ordering, "name").prefetch_related(
            "assets", "genres", "releases__platform"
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
        from django.db.models.functions import Floor

        company = self.get_object()
        # `(year // 10) * 10` → décennie. Sans `Floor`, MariaDB peut faire
        # une division float ; on cast en IntegerField pour stabilité.
        rows = (
            GameCompany.objects.filter(company=company)
            .exclude(game__first_release_year__isnull=True)
            .annotate(
                decade=Floor(models.F("game__first_release_year") / 10) * 10,
            )
            .values("decade", "role")
            .annotate(count=Count("game", distinct=True))
            .order_by("-decade", "role")
        )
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
    # `games` = related_name de GameAgeRating.age_rating → un AgeRating est
    # rattaché à plusieurs jeux via la table de jointure.
    games_relation = "games"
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

    def get(self, request, barcode: str) -> Response:
        release = get_object_or_404(
            GameRelease.objects.select_related("game", "platform__manufacturer").prefetch_related(
                "covers", "countries"
            ),
            barcode=barcode,
        )
        serializer = GameReleaseByBarcodeSerializer(release, context={"request": request})
        response = Response(serializer.data)
        response["Cache-Control"] = "public, max-age=60"
        response["Last-Modified"] = http_date(release.updated_at.timestamp())
        return response
