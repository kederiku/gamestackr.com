from django.db import models
from django.utils import timezone
from simple_history.models import HistoricalRecords

from core.models import SluggedModel, TimeStampedModel

from . import _HISTORY_EXCLUDED_TIMESTAMPS
from .company import Company
from .taxonomy import AgeRating, ContentDescriptor, Franchise, Genre, Tag


class GameQuerySet(models.QuerySet):
    """QuerySet de `Game` avec le filtre de visibilité publique."""

    def published(self) -> "GameQuerySet":
        """Exclut les brouillons et jeux dépubliés (`published_at` NULL).

        Source de vérité du workflow draft→published : tout queryset exposé via
        l'API publique passe par ce filtre (cf. `GameService`)."""
        return self.filter(published_at__isnull=False)


class Game(SluggedModel):
    class Category(models.TextChoices):
        MAIN_GAME = "MAIN_GAME", "Main game"
        DLC = "DLC", "DLC"
        EXPANSION = "EXPANSION", "Expansion"
        REMAKE = "REMAKE", "Remake"
        COLLECTION = "COLLECTION", "Collection"

    class Status(models.TextChoices):
        RELEASED = "RELEASED", "Released"
        EARLY_ACCESS = "EARLY_ACCESS", "Early access"
        BETA = "BETA", "Beta"
        ALPHA = "ALPHA", "Alpha"
        CANCELLED = "CANCELLED", "Cancelled"
        RUMORED = "RUMORED", "Rumored"

    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    description = models.TextField(blank=True)

    category = models.CharField(max_length=20, choices=Category.choices, default=Category.MAIN_GAME)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.RELEASED)
    first_release_year = models.PositiveSmallIntegerField(null=True, blank=True)
    parent_game = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="children",
        help_text="Jeu parent : pour un DLC/expansion, le main game ; pour un remake, l'original.",
    )

    genres = models.ManyToManyField(Genre, related_name="games", blank=True)
    franchises = models.ManyToManyField(Franchise, related_name="games", blank=True)
    tags = models.ManyToManyField(Tag, related_name="games", blank=True)

    # M2M self-référentielle asymétrique : un Game de catégorie COLLECTION
    # référence les Games qu'il contient (ex: 'UNCHARTED Collection' →
    # Uncharted 1, 2, 3). Asymétrique car la relation n'est pas réciproque
    # (Uncharted 1 est *contenu dans* la Collection, pas l'inverse). Le
    # reverse `part_of_collections` permet à un jeu de remonter ses
    # collections parents (un même jeu peut être dans plusieurs
    # collections — ex: Mass Effect 1 dans 'ME Trilogy' *et* 'ME Legendary
    # Edition'). Pas de contrainte DB pour limiter aux Games de catégorie
    # COLLECTION : validation côté admin/UI (cohérent avec `parent_game`).
    included_games = models.ManyToManyField(
        "self",
        symmetrical=False,
        blank=True,
        related_name="part_of_collections",
        help_text=(
            "Jeux inclus dans cette compilation (ex: 'UNCHARTED Collection' "
            "→ Uncharted 1, 2, 3). Réservé aux jeux de catégorie Collection."
        ),
    )

    # Visibilité publique. Publié par défaut (`default=timezone.now`) : un jeu
    # créé via le seed, l'import ou l'admin est visible immédiatement — aucun
    # chemin de création ne posait `published_at`, donc un défaut NULL aurait
    # rendu tout le catalogue invisible. Mettre le champ à NULL (« Dépublier »
    # en admin) RETIRE le jeu de l'API publique : le filtre vit dans
    # `GameQuerySet.published()`, appliqué par tous les querysets de
    # `GameService`. (La data migration 0024 a backfillé l'existant.)
    published_at = models.DateTimeField(
        null=True,
        blank=True,
        default=timezone.now,
        db_index=True,
        help_text="Date de publication. Vide = dépublié (invisible côté public).",
    )

    # Dénormalisation de la « listabilité » (affichage en liste/browse) : évite le
    # JOIN sur les playlists + le `.distinct()` à CHAQUE page de browse. Un jeu est
    # listable s'il est MAIN_GAME/COLLECTION OU s'il a ≥1 playlist visible (les
    # DLC/remakes orphelins restent cachés du browse). Valeur dérivée maintenue par
    # signaux (pre_save Game + post_save/delete Playlist) et backfillée par migration
    # — même pattern que `GameRelease.countries_hash`. ORTHOGONAL à `published_at`
    # (qui pilote la visibilité) : un jeu listable mais dépublié reste invisible.
    is_listable = models.BooleanField(
        default=False,
        db_index=True,
        help_text=(
            "Dénormalisé : jeu affichable en liste/browse (MAIN_GAME/COLLECTION, "
            "ou ≥1 playlist visible). Maintenu par signaux + backfill."
        ),
    )

    objects = GameQuerySet.as_manager()

    # Historique des modifications : qui a changé quoi quand (consultable depuis
    # l'admin via SimpleHistoryAdmin). Ne suit pas les M2M (genres/franchises/tags
    # /included_games) — c'est une limitation de simple_history. Suivre `created_at`
    # / `updated_at` est inutile (la version horodate déjà la modif).
    history = HistoricalRecords(excluded_fields=["created_at", "updated_at"])

    class Meta:
        ordering = ("name",)
        # Indispensable pour la cursor pagination (-created_at, -pk) à grande échelle.
        indexes = (
            models.Index(fields=["-created_at", "-id"]),
            models.Index(fields=["category", "first_release_year"]),
        )

    def __str__(self) -> str:
        # Format admin-friendly : "Nom (année)" pour distinguer rapidement
        # les jeux qui partagent un même titre à des époques différentes
        # (ex: 'Tomb Raider (1996)' vs 'Tomb Raider (2013)'). Affiché dans
        # l'autocomplete admin (ex: PlaylistAdmin → game), les inlines, les
        # list_filter, etc. Le frontend lit `game.name` directement, donc
        # ce changement n'a aucun impact côté API/UI utilisateur.
        if self.first_release_year:
            return f"{self.name} ({self.first_release_year})"
        return self.name

    def compute_is_listable(self) -> bool:
        """Source de vérité de `is_listable` (dénormalisé). MAIN_GAME/COLLECTION
        sont toujours listables ; les autres catégories (DLC/expansion/remake) le
        sont seulement si elles ont ≥1 playlist visible. Recalculé par les signaux.
        Indépendant de `published_at`."""
        if self.category in (self.Category.MAIN_GAME, self.Category.COLLECTION):
            return True
        if not self.pk:
            return False
        return self.playlists.visible().exists()


class GameAlternativeName(TimeStampedModel):
    """Nom alternatif d'un jeu : nom original (avant traduction), traduction
    localisée, romanisation, alias communautaire, ancien titre.

    `Game.name` reste le titre principal d'affichage (listes, cartes, H1, SEO,
    slug — comportement inchangé). Cette table enrichit la donnée pour :
    - la page de détail (sous-titre H1 « aka <nom original> » + section
      « À propos » listant tous les noms typés)
    - la recherche (taper « BG3 » trouve « Baldur's Gate 3 » via un ALIAS,
      taper « The Plucky Squire » trouve « Le Vaillant Petit Page » via le
      ORIGINAL)

    Le « nom original » est juste `kind=ORIGINAL` (pas un champ séparé sur Game)
    pour avoir une seule mécanique à maintenir : un Game peut avoir 0 entrée
    ORIGINAL (le name principal EST déjà l'original) ou 1 (le name principal
    est une traduction).
    """

    class Kind(models.TextChoices):
        ORIGINAL = "ORIGINAL", "Nom original"
        LOCALIZED = "LOCALIZED", "Nom localisé"
        ROMANIZATION = "ROMANIZATION", "Romanisation"
        ALIAS = "ALIAS", "Acronyme / Alias"
        HISTORICAL = "HISTORICAL", "Ancien titre"
        # Catégorie « catch-all » pour les variantes qui ne rentrent dans
        # aucune des autres : édition spéciale renommée, sous-titre marketing
        # régional, nom commercial vs nom de code, etc.
        OTHER = "OTHER", "Nom alternatif"

    game = models.ForeignKey(
        Game,
        on_delete=models.CASCADE,
        related_name="alternative_names",
    )
    name = models.CharField(max_length=200)
    kind = models.CharField(max_length=20, choices=Kind.choices)
    # Code ISO 639-1 (fr, en, ja, de…). Optionnel : un ALIAS « BG3 » ou une
    # ROMANIZATION technique n'ont pas forcément de langue spécifique.
    language = models.CharField(max_length=8, blank=True, default="")
    comment = models.CharField(
        max_length=200,
        blank=True,
        default="",
        help_text="Note libre, ex: « Sortie japonaise originale », « Acronyme communautaire »",
    )
    history = HistoricalRecords(excluded_fields=_HISTORY_EXCLUDED_TIMESTAMPS)

    class Meta:
        ordering = ("game", "kind", "language", "name")
        indexes = (
            models.Index(fields=["game", "kind"]),
            # Index sur `name` pour le coût du `LIKE %term%` ajouté dans
            # GameViewSet.search_fields = (..., "alternative_names__name").
            models.Index(fields=["name"]),
        )
        constraints = (
            # Empêche les doublons exacts (même alias en double sur le même
            # jeu). Autorise plusieurs LOCALIZED dans la même langue (rare
            # mais légitime : sous-titre vs titre court vs forme longue).
            models.UniqueConstraint(
                fields=("game", "kind", "language", "name"),
                name="unique_game_alt_name",
            ),
        )

    def __str__(self) -> str:
        suffix = f" [{self.language}]" if self.language else ""
        return f"{self.name}{suffix} ({self.get_kind_display()})"


class GameCompany(TimeStampedModel):
    """Jointure Game ↔ Company avec rôle. Une même Company peut être à plusieurs rôles sur un même jeu."""

    class Role(models.TextChoices):
        DEVELOPER = "DEVELOPER", "Developer"
        PUBLISHER = "PUBLISHER", "Publisher"
        PORTER = "PORTER", "Porter"
        SUPPORTER = "SUPPORTER", "Supporter"

    game = models.ForeignKey(Game, on_delete=models.CASCADE, related_name="companies")
    company = models.ForeignKey(Company, on_delete=models.PROTECT, related_name="games")
    role = models.CharField(max_length=20, choices=Role.choices)

    class Meta:
        ordering = ("role", "company__name")
        constraints = (
            models.UniqueConstraint(
                fields=("game", "company", "role"),
                name="unique_game_company_role",
            ),
        )
        indexes = (
            models.Index(fields=["game", "role"]),
            models.Index(fields=["company", "role"]),
        )

    def __str__(self) -> str:
        return f"{self.game.name} — {self.get_role_display()}: {self.company.name}"


class GameAgeRating(TimeStampedModel):
    """Classification d'un jeu par un organisme (PEGI/ESRB/USK/CERO).

    Lié au Game (pas à GameRelease) : l'organization joue le rôle de région
    (PEGI=EU, ESRB=NA, USK=DE, CERO=JP). Évite la duplication par plateforme.
    """

    game = models.ForeignKey(Game, on_delete=models.CASCADE, related_name="age_ratings")
    age_rating = models.ForeignKey(AgeRating, on_delete=models.PROTECT, related_name="games")
    descriptors = models.ManyToManyField(ContentDescriptor, blank=True, related_name="games")

    class Meta:
        ordering = ("age_rating__organization",)
        constraints = (
            models.UniqueConstraint(
                fields=("game", "age_rating"),
                name="unique_game_age_rating",
            ),
        )
        indexes = (models.Index(fields=["game", "age_rating"]),)

    def __str__(self) -> str:
        return f"{self.game.name} — {self.age_rating}"


class GameExternalLink(TimeStampedModel):
    """Lien externe optionnel d'un jeu vers une boutique, un référencement
    ou une page éditoriale (Steam, Epic, Wikipedia, IGDB, etc.).

    Le rendu front (sidebar méta de la fiche jeu) liste ces liens groupés par
    `kind` avec une icône appropriée. La table reste optionnelle : la majorité
    des jeux du catalogue n'auront pas de liens externes seedés au départ ;
    l'admin permet d'en ajouter manuellement au fil du temps.

    Contrainte unique (`game`, `kind`) : on ne stocke qu'une URL par
    plateforme et par jeu — pas de doublons "Steam US" vs "Steam EU" qui
    pollueraient l'affichage. Pour ce cas, utiliser `OTHER` + URL spécifique.
    """

    class Kind(models.TextChoices):
        STEAM = "STEAM", "Steam"
        EPIC = "EPIC", "Epic Games Store"
        GOG = "GOG", "GOG"
        NINTENDO = "NINTENDO", "Nintendo eShop"
        PLAYSTATION = "PLAYSTATION", "PlayStation Store"
        XBOX = "XBOX", "Xbox / Microsoft Store"
        WIKIPEDIA = "WIKIPEDIA", "Wikipédia"
        IGDB = "IGDB", "IGDB"
        OFFICIAL = "OFFICIAL", "Site officiel"
        OTHER = "OTHER", "Autre"

    game = models.ForeignKey(
        Game,
        on_delete=models.CASCADE,
        related_name="external_links",
    )
    kind = models.CharField(max_length=20, choices=Kind.choices)
    url = models.URLField(max_length=500)
    history = HistoricalRecords(excluded_fields=_HISTORY_EXCLUDED_TIMESTAMPS)

    class Meta:
        ordering = ("game", "kind")
        indexes = (models.Index(fields=["game", "kind"]),)
        constraints = (
            models.UniqueConstraint(
                fields=("game", "kind"),
                name="unique_game_external_link_kind",
            ),
        )

    def __str__(self) -> str:
        return f"{self.game.name} — {self.get_kind_display()}"
