"""Services métier catalogs.

Construit les querysets annotés/préfetchés (jeux, studios) hors des ViewSets,
pour les garder fins (orchestration HTTP) et rendre la logique de données
testable sans RequestFactory et réutilisable. Les méthodes prennent des
arguments explicites (pas de `self`/`request`) et retournent des QuerySets
paresseux — la pagination et la sérialisation restent côté view.

La mécanique HTTP (redirect 302 sur slug archivé, calcul ETag, headers de
cache) reste volontairement dans les ViewSets : ce n'est pas de la logique
métier de données.
"""

from __future__ import annotations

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
from django.db.models.functions import Floor
from streaming.models import Playlist

from .models import Company, CompanyEvent, CompanyNameHistory, Game, GameCompany
from .queries.game_cards import GAME_LIST_PREFETCH


class GameService:
    """Querysets Game (list / détail / agrégats studio)."""

    # Ordering whitelist des jeux par rôle (toolbar studio) : on n'expose pas
    # tout `?ordering=` de DRF pour ne pas casser la pagination sur un champ
    # arbitraire.
    ROLE_GAMES_ORDERING_WHITELIST = frozenset(
        ("-first_release_year", "first_release_year", "name", "-name")
    )

    @staticmethod
    def list_queryset() -> QuerySet[Game]:
        """Liste browse/home : seuls les jeux LISTABLES (MAIN_GAME/COLLECTION, ou
        ≥1 playlist visible) via le champ dénormalisé `is_listable` → plus de JOIN
        sur les playlists ni de `.distinct()` par page (la valeur est maintenue par
        signaux + backfill). Cache toujours les DLC/remakes orphelins. Prefetch
        aligné sur GameListSerializer."""
        return (
            Game.objects.published().filter(is_listable=True).prefetch_related(*GAME_LIST_PREFETCH)
        )

    @staticmethod
    def detail_queryset() -> QuerySet[Game]:
        """Fiche détail : prefetch large + annotations playlists (count +
        durée totale cumulée des playlists visibles)."""
        # Subquery : total des durations videos pour les playlists visibles du
        # jeu (group by game). Sous-requête plutôt qu'un annotate avec JOIN
        # direct sur `playlists__videos__duration_seconds` pour éviter le
        # produit cartésien avec `playlists_count` (distinct=True).
        playlist_total_duration_subquery = (
            Playlist.objects.visible()
            .filter(game_id=OuterRef("pk"))
            .values("game_id")
            .annotate(total=Sum("videos__duration_seconds"))
            .values("total")
        )
        return (
            Game.objects.published()
            .select_related("parent_game")
            .prefetch_related(
                "genres",
                "franchises",
                "tags",
                "assets",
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
                "alternative_names",
                "external_links",
            )
            .annotate(
                playlists_count=Count(
                    "playlists", filter=Q(playlists__is_visible=True), distinct=True
                ),
                total_playlists_duration_seconds=Subquery(
                    playlist_total_duration_subquery,
                    output_field=IntegerField(),
                ),
            )
        )

    @staticmethod
    def year_range_bounds() -> dict[str, int | None]:
        """Bornes (min/max) de `first_release_year` du catalogue complet."""
        return Game.objects.published().aggregate(
            min=Min("first_release_year"), max=Max("first_release_year")
        )

    @staticmethod
    def role_games_queryset(
        company: Company,
        role: str,
        *,
        decade: int | None = None,
        search: str = "",
        ordering: str | None = None,
    ) -> QuerySet[Game]:
        """Jeux d'un studio filtrés par rôle (DEV/PUB), avec décennie/recherche
        optionnelles. Ordering whitelisté, tie-breaker `name` pour stabilité de
        la cursor pagination."""
        qs = (
            Game.objects.published()
            .filter(companies__company=company, companies__role=role)
            .distinct()
        )
        if decade is not None:
            qs = qs.filter(first_release_year__gte=decade, first_release_year__lt=decade + 10)
        if search:
            qs = qs.filter(name__icontains=search)
        if ordering not in GameService.ROLE_GAMES_ORDERING_WHITELIST:
            ordering = "-first_release_year"
        # GAME_LIST_PREFETCH complet : ces jeux sont rendus par GameListSerializer
        # (cf. CompanyViewSet._role_games), donc `age_ratings__age_rating__organization`
        # est requis sinon N+1 sur `primary_age_rating` de chaque card.
        return qs.order_by(ordering, "name").prefetch_related(*GAME_LIST_PREFETCH)

    @staticmethod
    def games_decades_rows(company: Company) -> QuerySet:
        """Compteurs [{decade, role, count}] d'un studio (1 GROUP BY). Exclut
        les jeux sans `first_release_year` (décennie indéterminée)."""
        return (
            GameCompany.objects.filter(company=company)
            .exclude(game__first_release_year__isnull=True)
            .annotate(decade=Floor(models.F("game__first_release_year") / 10) * 10)
            .values("decade", "role")
            .annotate(count=Count("game", distinct=True))
            .order_by("-decade", "role")
        )


class CompanyService:
    """Querysets Company (list / détail) + résolution de slug archivé."""

    @staticmethod
    def list_queryset() -> QuerySet[Company]:
        """Index /studios : cards riches (logo + flag + count). `.order_by`
        explicite car l'annotation Count introduit un GROUP BY qui ferait
        perdre le default ordering Meta à la pagination DRF."""
        return (
            Company.objects.select_related("country")
            .annotate(games_count=Count("games__game", distinct=True))
            .order_by("name")
        )

    @staticmethod
    def detail_queryset() -> QuerySet[Company]:
        """Fiche studio : prefetch events/children/history + 3 compteurs
        (total / developed / published, distinct)."""
        return (
            Company.objects.select_related("country", "parent")
            .prefetch_related(
                "children",
                # Events : prefetch des FK related_company + logo_history via
                # select_related sur le queryset prefetch — sinon N+1 sur le
                # rendu nested CompanyMini / CompanyLogoHistory.
                Prefetch(
                    "events",
                    queryset=CompanyEvent.objects.select_related("related_company", "logo_history"),
                ),
                "name_history",
                "logo_history",
                "external_links",
            )
            .annotate(
                games_count=Count("games__game", distinct=True),
                developed_count=Count("games", filter=Q(games__role="DEVELOPER"), distinct=True),
                published_count=Count("games", filter=Q(games__role="PUBLISHER"), distinct=True),
            )
        )

    @staticmethod
    def resolve_archived_slug(slug: str) -> Company | None:
        """Retourne la Company dont un ancien slug archivé matche `slug`, ou
        None. Utilisé pour rediriger (302) vers le slug canonique courant."""
        archived = CompanyNameHistory.objects.filter(slug=slug).select_related("company").first()
        return archived.company if archived is not None else None
