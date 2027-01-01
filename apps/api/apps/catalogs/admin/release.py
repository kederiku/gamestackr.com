from django import forms
from django.contrib import admin, messages
from simple_history.admin import SimpleHistoryAdmin
from unfold.admin import ModelAdmin, TabularInline
from unfold.decorators import display

from core.admin.history import HistoryReadabilityMixin
from core.admin.mixins import ExtraOnCreateOnlyInline, UpdatedAtOrderingMixin

from ..models import GameRelease, RegionGroup, ReleaseAsset


class ReleaseAssetInline(ExtraOnCreateOnlyInline, TabularInline):
    model = ReleaseAsset
    fields = ("type", "image", "alt_text", "order", "variants_status")
    readonly_fields = ("variants_status",)
    show_change_link = True
    tab = True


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


class GameReleaseAdmin(
    UpdatedAtOrderingMixin, HistoryReadabilityMixin, SimpleHistoryAdmin, ModelAdmin
):
    form = GameReleaseAdminForm
    list_display = (
        "game",
        "platform",
        "edition",
        "geography_display",
        "show_status",
        "release_date",
        "barcode",
    )
    list_filter = ("platform", "is_worldwide", "status", "countries__macro_region")
    # `=barcode` (préfixe `=`) = match exact, indexable. Permet de scanner un
    # EAN-13 et trouver instantanément la release sans LIKE '%...%'.
    search_fields = ("=barcode", "game__name", "edition", "countries__code", "countries__name")
    search_help_text = (
        "Scan EAN/UPC pour match exact, ou recherche partielle par jeu/édition/code pays."
    )
    autocomplete_fields = ("game", "platform")
    filter_horizontal = ("countries",)
    inlines = (ReleaseAssetInline,)
    list_select_related = ("game", "platform")
    date_hierarchy = "release_date"
    save_on_top = True
    compressed_fields = True
    warn_unsaved_form = True
    list_per_page = 50
    readonly_fields = ("countries_hash", "created_at", "updated_at")
    actions = ("mark_as_released",)

    def get_queryset(self, request):
        # `geography_display` itère sur countries → sans prefetch, 1 query par
        # ligne. Avec, 1 query agrégée pour TOUS les pays de TOUTES les rows.
        return super().get_queryset(request).prefetch_related("countries")

    fieldsets = (
        ("Identité", {"fields": ("game", "platform", "edition", "barcode")}),
        ("Géographie", {"fields": ("is_worldwide", "countries", "apply_region_group")}),
        ("Sortie", {"fields": ("status", "release_date")}),
        (
            "Métadonnées",
            {"fields": ("countries_hash", "created_at", "updated_at"), "classes": ("collapse",)},
        ),
    )

    def save_related(self, request, form, formsets, change):
        # Le M2M `countries` est sauvé par save_m2m() avant ce hook ; on peut
        # donc l'écraser ici si l'utilisateur a choisi un groupe à appliquer.
        super().save_related(request, form, formsets, change)
        group = form.cleaned_data.get("apply_region_group")
        if group:
            form.instance.countries.set(group.countries.all())

    @display(
        description="Status",
        ordering="status",
        label={
            GameRelease.Status.RELEASED: "success",
            GameRelease.Status.EARLY_ACCESS: "info",
            GameRelease.Status.TBA: "warning",
            GameRelease.Status.CANCELLED: "danger",
        },
    )
    def show_status(self, obj):
        return obj.status, obj.get_status_display()

    @display(description="Géographie", ordering="is_worldwide")
    def geography_display(self, obj):
        # Mondial → "🌍 Worldwide". Sinon liste compactée des codes pays. Limite
        # à 6 codes pour ne pas exploser le changelist ; le détail est dans le
        # change form. On itère sur `obj.countries.all()` (pas `.values_list`)
        # pour bénéficier du prefetch_related défini dans get_queryset.
        if obj.is_worldwide:
            return "🌍 Worldwide"
        codes = [c.code for c in obj.countries.all()]
        if not codes:
            return "—"
        if len(codes) > 7:
            return ", ".join(codes[:6]) + " …"
        return ", ".join(codes)

    @admin.action(description="Marquer comme « Released »")
    def mark_as_released(self, request, queryset):
        updated = queryset.update(status=GameRelease.Status.RELEASED)
        self.message_user(request, f"{updated} release(s) mise(s) à jour.", level=messages.SUCCESS)
