import django_filters
from django.db.models import Count, Q

from .models import (
    AgeRating,
    Company,
    ContentDescriptor,
    Country,
    Franchise,
    Game,
    Genre,
    Platform,
    Tag,
)


class AgeRatingFilter(django_filters.FilterSet):
    """Filtre pour `/v1/age-ratings/`. `?organization=PEGI` (code court)
    fonctionne malgré le FK : on filtre par `organization__code`."""

    organization = django_filters.CharFilter(field_name="organization__code")

    class Meta:
        model = AgeRating
        fields = ("organization",)


class ContentDescriptorFilter(django_filters.FilterSet):
    """Idem AgeRatingFilter pour ContentDescriptor."""

    organization = django_filters.CharFilter(field_name="organization__code")

    class Meta:
        model = ContentDescriptor
        fields = ("organization",)


class CompanyFilter(django_filters.FilterSet):
    """Filtres pour `/v1/companies/`. `has_games=true` est utilisé par la
    page d'index `/studios` côté web : on n'expose que les studios qui ont
    au moins un jeu rattaché (sinon page vide → bruit pour l'utilisateur)."""

    has_games = django_filters.BooleanFilter(method="filter_has_games")

    class Meta:
        model = Company
        fields = ("has_games",)

    def filter_has_games(self, queryset, name, value):
        if value is None:
            return queryset
        # `games` = related_name de GameCompany.company. distinct() pour
        # éviter qu'un studio dev+publisher du même jeu soit compté 2x.
        annotated = queryset.annotate(_n=Count("games__game", distinct=True))
        if value:
            return annotated.filter(_n__gt=0)
        # value False → studios sans aucun jeu rattaché.
        return annotated.filter(_n=0)


class GameFilter(django_filters.FilterSet):
    genre = django_filters.ModelMultipleChoiceFilter(
        field_name="genres",
        queryset=Genre.objects.all(),
        conjoined=False,  # OR : matche si au moins un des genres correspond
    )
    franchise = django_filters.ModelMultipleChoiceFilter(
        field_name="franchises",
        queryset=Franchise.objects.all(),
        conjoined=False,
    )
    tag = django_filters.ModelMultipleChoiceFilter(
        field_name="tags",
        queryset=Tag.objects.all(),
        conjoined=False,
    )
    platform = django_filters.ModelMultipleChoiceFilter(
        field_name="releases__platform",
        queryset=Platform.objects.all(),
        conjoined=False,
    )
    company = django_filters.ModelMultipleChoiceFilter(
        field_name="companies__company",
        queryset=Company.objects.all(),
        conjoined=False,
    )
    # Filtre par classification (PEGI 18, ESRB M, USK 16, …). Va via la
    # jointure GameAgeRating.age_rating. Sert la page hub `/age-ratings/<slug>`
    # côté web/mobile via `useGamesByAgeRating`.
    age_rating = django_filters.ModelChoiceFilter(
        field_name="age_ratings__age_rating",
        queryset=AgeRating.objects.all(),
    )
    year = django_filters.NumberFilter(
        field_name="first_release_year",
        help_text="DEPRECATED — use year_min / year_max for ranges. Kept for backward compat.",
    )
    year_min = django_filters.NumberFilter(field_name="first_release_year", lookup_expr="gte")
    year_max = django_filters.NumberFilter(field_name="first_release_year", lookup_expr="lte")
    category = django_filters.ChoiceFilter(choices=Game.Category.choices)
    # Géographie : on matche les jeux qui ont au moins une release ciblant le pays
    # (ou une release mondiale, qui couvre implicitement tous les pays).
    country = django_filters.ModelMultipleChoiceFilter(
        queryset=Country.objects.all(),
        to_field_name="code",
        method="filter_by_country",
    )
    macro_region = django_filters.ChoiceFilter(
        choices=Country.MacroRegion.choices,
        method="filter_by_macro_region",
    )
    worldwide = django_filters.BooleanFilter(
        field_name="releases__is_worldwide",
    )

    class Meta:
        model = Game
        fields = (
            "genre",
            "franchise",
            "tag",
            "platform",
            "company",
            "age_rating",
            "year",
            "year_min",
            "year_max",
            "category",
            "country",
            "macro_region",
            "worldwide",
        )

    def filter_by_country(self, queryset, name, value):
        # Multi-valeurs OR : matche si une release du jeu cible un des pays demandés
        # OU est mondiale (les releases mondiales sortent partout).
        # `.distinct()` : la double jointure releases→countries produit un row par
        # release/pays matchant → un même jeu remonte plusieurs fois. Le viewset
        # applique déjà distinct() dans filter_queryset, mais on le pose ici aussi
        # pour les appels directs (commande, test) hors de ce chemin (idempotent).
        if not value:
            return queryset
        codes = [c.code for c in value]
        return queryset.filter(
            Q(releases__countries__code__in=codes) | Q(releases__is_worldwide=True)
        ).distinct()

    def filter_by_macro_region(self, queryset, name, value):
        # Matche si une release a un pays dans la macro-région OU est mondiale.
        # `.distinct()` : cf. filter_by_country — la jointure peut dédoubler un jeu
        # ayant plusieurs releases/pays dans la macro-région.
        return queryset.filter(
            Q(releases__countries__macro_region=value) | Q(releases__is_worldwide=True)
        ).distinct()
