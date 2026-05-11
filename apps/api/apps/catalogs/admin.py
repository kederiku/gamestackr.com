from django import forms
from django.contrib import admin

from .models import (
    AgeRating,
    Asset,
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
    RatingOrganization,
    RegionGroup,
    ReleaseAsset,
    Tag,
)


class AssetInline(admin.TabularInline):
    model = Asset
    extra = 1
    fields = ("type", "image", "alt_text", "order")


class GameCompanyInline(admin.TabularInline):
    model = GameCompany
    extra = 1
    autocomplete_fields = ("company",)
    fields = ("role", "company")


class GameReleaseInline(admin.TabularInline):
    model = GameRelease
    extra = 1
    autocomplete_fields = ("platform",)
    fields = ("platform", "edition", "is_worldwide", "release_date", "status", "barcode")
    show_change_link = True  # Permet de naviguer vers la release pour éditer ses covers + countries


class GameAgeRatingInline(admin.TabularInline):
    model = GameAgeRating
    extra = 1
    autocomplete_fields = ("age_rating",)
    filter_horizontal = ("descriptors",)
    fields = ("age_rating", "descriptors")


@admin.register(Game)
class GameAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "category", "status", "first_release_year", "updated_at")
    search_fields = ("name", "slug")
    # `RelatedOnlyFieldListFilter` n'affiche que les valeurs effectivement
    # liées à un Game, donc le sidebar scale avec l'usage et non avec la
    # taille des tables (utile pour `tags` qui peut grandir).
    list_filter = (
        "category",
        "status",
        ("genres", admin.RelatedOnlyFieldListFilter),
        ("franchises", admin.RelatedOnlyFieldListFilter),
        ("tags", admin.RelatedOnlyFieldListFilter),
    )
    prepopulated_fields = {"slug": ("name",)}
    filter_horizontal = ("genres", "franchises", "tags")
    # `included_games` en autocomplete (et non filter_horizontal) : le widget
    # M2M par défaut charge TOUS les Games dans deux listes, ce qui devient
    # lent à mesure que le catalogue grandit. L'autocomplete utilise
    # `search_fields = ("name", "slug")` ci-dessus pour la recherche AJAX.
    autocomplete_fields = ("parent_game", "included_games")
    inlines = (AssetInline, GameCompanyInline, GameReleaseInline, GameAgeRatingInline)


class _SluggedTaxonomyAdmin(admin.ModelAdmin):
    """Base partagée pour les taxonomies simples (Genre, Franchise, Tag, Company).

    Toutes ces tables ont le même pattern admin : `name` + `slug` auto-rempli.
    Évite de copier-coller 5 classes ModelAdmin identiques."""

    list_display = ("name", "slug")
    search_fields = ("name", "slug")
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Genre)
class GenreAdmin(_SluggedTaxonomyAdmin):
    pass


@admin.register(Franchise)
class FranchiseAdmin(_SluggedTaxonomyAdmin):
    pass


@admin.register(Tag)
class TagAdmin(_SluggedTaxonomyAdmin):
    pass


@admin.register(Company)
class CompanyAdmin(_SluggedTaxonomyAdmin):
    pass


@admin.register(Platform)
class PlatformAdmin(admin.ModelAdmin):
    list_display = ("name", "abbreviation", "manufacturer", "slug")
    search_fields = ("name", "abbreviation", "slug")
    prepopulated_fields = {"slug": ("name",)}
    autocomplete_fields = ("manufacturer",)


@admin.register(RatingOrganization)
class RatingOrganizationAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "slug", "website_url")
    search_fields = ("code", "name", "slug")
    prepopulated_fields = {"slug": ("code",)}


@admin.register(AgeRating)
class AgeRatingAdmin(admin.ModelAdmin):
    list_display = ("organization", "code", "label", "slug")
    list_filter = ("organization",)
    search_fields = ("code", "label", "slug")
    autocomplete_fields = ("organization",)


@admin.register(ContentDescriptor)
class ContentDescriptorAdmin(admin.ModelAdmin):
    list_display = ("organization", "code", "label", "slug")
    list_filter = ("organization",)
    search_fields = ("code", "label", "slug")
    autocomplete_fields = ("organization",)


@admin.register(Asset)
class AssetAdmin(admin.ModelAdmin):
    list_display = ("game", "type", "order", "updated_at")
    list_filter = ("type",)
    search_fields = ("game__name",)
    autocomplete_fields = ("game",)


class ReleaseAssetInline(admin.TabularInline):
    model = ReleaseAsset
    extra = 1
    fields = ("type", "image", "alt_text", "order")


class GameReleaseAdminForm(forms.ModelForm):
    """Ajoute un champ `apply_region_group` non-modèle : sélectionner un groupe
    pré-défini (EU/DACH/Benelux/...) qui REMPLACE la M2M `countries` au save.

    Permet de cocher 'EU' en 1 clic au lieu de 27 cases. Le groupe n'est PAS
    stocké : countries M2M reste source de vérité unique. Si l'admin retoque
    countries après, le préfix joue son rôle de raccourci, point.

    UX :
    - Un script JS (`gamerelease_form.js`) décoche automatiquement `is_worldwide`
      dès qu'un groupe ou un pays est sélectionné, pour éviter les collisions
      `unique_together` côté backend.
    - Le clean() ci-dessous gère le fallback serveur (formulaire sans JS) et
      détecte les collisions précocement pour afficher un message clair.
    """

    apply_region_group = forms.ModelChoiceField(
        queryset=RegionGroup.objects.all(),
        required=False,
        label="Appliquer un groupe (raccourci)",
        help_text=(
            "Si choisi, REMPLACE la liste de countries ci-dessous au save par "
            "celle du groupe. Le champ ne stocke rien, il sert juste de raccourci."
        ),
    )

    class Meta:
        model = GameRelease
        # On expose les champs métiers du modèle ; les champs auto (id,
        # created_at, updated_at, countries_hash) sont volontairement omis.
        fields = (
            "game",
            "platform",
            "edition",
            "is_worldwide",
            "countries",
            "release_date",
            "status",
            "barcode",
        )

    class Media:
        js = ("catalogs/admin/gamerelease_form.js",)

    def clean(self):
        cleaned = super().clean()
        group = cleaned.get("apply_region_group")
        countries = cleaned.get("countries")
        countries_list = list(countries) if countries is not None else []
        is_worldwide = cleaned.get("is_worldwide", False)

        # Sélectionner un groupe OU des pays = automatiquement non-mondial.
        # Évite la collision unique_together quand l'utilisateur oublie de
        # décocher is_worldwide (le JS le fait déjà côté client, ceci est le
        # filet de sécurité pour les soumissions sans JS).
        if group is not None or countries_list:
            cleaned["is_worldwide"] = False
            is_worldwide = False

        # Pré-calcule le hash final pour que le pre_save signal n'écrive pas
        # un hash intermédiaire qui pourrait collisionner.
        if group is not None:
            target_codes = sorted(group.countries.values_list("code", flat=True))
            self.instance._pending_countries_hash = "-".join(target_codes)
        elif countries_list:
            self.instance._pending_countries_hash = "-".join(sorted(c.code for c in countries_list))
        elif is_worldwide:
            self.instance._pending_countries_hash = "WW"

        # Détection précoce de la collision pour un message UX clair (vs un
        # IntegrityError 500 brut au save).
        future_hash = getattr(self.instance, "_pending_countries_hash", None)
        if future_hash is not None and cleaned.get("game") and cleaned.get("platform"):
            qs = GameRelease.objects.filter(
                game=cleaned["game"],
                platform=cleaned["platform"],
                edition=cleaned.get("edition") or "",
                countries_hash=future_hash,
            )
            if self.instance.pk:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                geo_label = "mondiale" if future_hash == "WW" else f"avec {future_hash}"
                raise forms.ValidationError(
                    f"Une release {geo_label} existe déjà pour ce jeu, cette "
                    "plateforme et cette édition. Modifie-la directement, ou "
                    "utilise une édition différente (ex: « Collector »).",
                )

        return cleaned


@admin.register(GameRelease)
class GameReleaseAdmin(admin.ModelAdmin):
    form = GameReleaseAdminForm
    list_display = ("game", "platform", "edition", "is_worldwide", "release_date", "barcode")
    list_filter = ("platform", "is_worldwide", "status", "countries__macro_region")
    search_fields = ("game__name", "barcode", "edition", "countries__code", "countries__name")
    autocomplete_fields = ("game", "platform")
    filter_horizontal = ("countries",)
    inlines = (ReleaseAssetInline,)

    def save_related(self, request, form, formsets, change):
        # Le M2M `countries` est sauvé par save_m2m() avant ce hook ; on peut
        # donc l'écraser ici si l'utilisateur a choisi un groupe à appliquer.
        super().save_related(request, form, formsets, change)
        group = form.cleaned_data.get("apply_region_group")
        if group:
            form.instance.countries.set(group.countries.all())


@admin.register(Country)
class CountryAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "macro_region", "slug")
    list_filter = ("macro_region",)
    search_fields = ("code", "name", "slug")
    prepopulated_fields = {"slug": ("code",)}


@admin.register(RegionGroup)
class RegionGroupAdmin(admin.ModelAdmin):
    list_display = ("slug", "name", "countries_count", "has_flag")
    search_fields = ("slug", "name")
    filter_horizontal = ("countries",)
    readonly_fields = ("countries_hash",)

    def countries_count(self, obj: RegionGroup) -> int:
        return obj.countries.count()

    countries_count.short_description = "# countries"

    def has_flag(self, obj: RegionGroup) -> bool:
        return bool(obj.flag)

    has_flag.short_description = "Flag?"
    has_flag.boolean = True


@admin.register(ReleaseAsset)
class ReleaseAssetAdmin(admin.ModelAdmin):
    list_display = ("release", "type", "order", "updated_at")
    list_filter = ("type",)
    search_fields = ("release__game__name", "release__barcode")
    autocomplete_fields = ("release",)
