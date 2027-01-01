from django import forms
from django.contrib import messages
from django.db.models import Count
from simple_history.admin import SimpleHistoryAdmin
from unfold.admin import ModelAdmin, TabularInline
from unfold.decorators import display

from core.admin.history import HistoryReadabilityMixin
from core.admin.mixins import UnfoldImportExportMixin, UpdatedAtOrderingMixin
from core.admin.widgets import image_thumb

from ..admin_filters import CompanyHasEventsFilter, CompanyHasLogoFilter
from ..models import (
    Company,
    CompanyEvent,
    CompanyExternalLink,
    CompanyLogoHistory,
    CompanyNameHistory,
)


class CompanyEventInline(TabularInline):
    """Timeline éditoriale d'événements (fondation, acquisition, fusion,
    changement de logo…).

    `extra=1` : affiche une ligne vide au chargement, beaucoup plus
    découvrable que d'aller chercher le bouton "Add another" en bas de page.
    `autocomplete_fields` sur related_company / logo_history pour pointer
    une entité liée sans connaître son id."""

    model = CompanyEvent
    fk_name = "company"
    extra = 1
    autocomplete_fields = ("related_company", "logo_history")
    fields = (
        "year",
        "month",
        "kind",
        "title",
        "description",
        "related_company",
        "logo_history",
    )
    ordering = ("year", "month", "id")
    verbose_name_plural = "Timeline"
    tab = True  # rend l'inline en onglet (cf. unfold)


class CompanyNameHistoryInline(TabularInline):
    """Anciens noms d'un studio + slugs d'époque (redirect 302).

    Workflow rename : créer la ligne ici AVANT de modifier Company.slug
    pour ne pas casser les anciens liens. Cf. CompanyViewSet.get_object
    qui interroge cette table en fallback 404."""

    model = CompanyNameHistory
    extra = 1
    fields = ("name", "slug", "valid_from_year", "valid_to_year", "comment")
    verbose_name_plural = "Anciens noms"
    tab = True


class CompanyLogoHistoryInline(TabularInline):
    """Versions historiques du logo (frise éditoriale "Évolution du logo").

    L'admin upload chaque ancienne version avec ses dates de validité.
    Le logo *courant* reste sur Company.logo (non géré ici). Le preview
    `image_preview` rend une miniature 36px pour vérifier visuellement
    le bon fichier."""

    model = CompanyLogoHistory
    extra = 1
    fields = ("image_preview", "image", "valid_from_year", "valid_to_year", "comment")
    readonly_fields = ("image_preview",)
    verbose_name_plural = "Logos historiques"
    tab = True

    @display(description="Aperçu")
    def image_preview(self, obj):
        return image_thumb(obj.image, size=36) if obj.pk else "—"


class CompanyExternalLinkInline(TabularInline):
    """Liens externes du studio (Wikipédia, MobyGames, Twitter…)."""

    model = CompanyExternalLink
    extra = 1
    fields = ("kind", "url")
    verbose_name_plural = "Liens externes"
    tab = True


class CompanyAdminForm(forms.ModelForm):
    """Form admin avec help_texts ciblés.

    Pose les indications directement sous chaque input du formulaire admin
    — gain d'UX sans toucher au model (et donc sans migration vide juste
    pour de la doc). Le model garde des champs neutres, réutilisables
    par d'autres formulaires (DRF browsable API, mobile app, etc.) qui
    auront leurs propres help_texts si nécessaire."""

    class Meta:
        model = Company
        fields = "__all__"  # noqa: DJ007 — formulaire admin volontairement large (help_texts enrichis dispatchés sur tous les fields actuels et futurs)
        help_texts = {
            "name": "Nom officiel du studio. Le slug se génère automatiquement à partir de ce nom (modifiable ensuite).",
            "slug": "Identifiant URL (ex: /studios/<slug>/). Si renommé, ajouter l'ancien slug dans 'Anciens noms' pour préserver les liens externes.",
            "description": "Texte libre, multi-paragraphes. Affiché en prose sous le hero de la fiche.",
            "logo": "Logo courant. SVG (préféré) ou raster (PNG/JPG). Si tu remplaces le logo et veux préserver l'ancien dans la frise « Évolution du logo », ajoute d'abord une entrée « Logos historiques ». Sans logo, un placeholder coloré avec l'initiale est utilisé.",
            "country": "Pays du siège (HQ). Un seul — les studios multi-pays sont modélisés via filiales (parent/children).",
            "founded_year": "Année seule (ex: 1986). Pas de date complète — les sources publiques donnent rarement le jour.",
            "closed_year": "Année de fermeture si applicable (laisser vide si le studio est encore actif).",
            "status": "ACTIVE = opérationnel · ACQUIRED = racheté mais existe en filiale · MERGED = fusionné avec un autre · CLOSED = fermé · DEFUNCT = disparu.",
            "parent": "Maison mère / groupe propriétaire. Cycles interdits (validation Python).",
            "parent_relation": "Type de la relation avec le parent. Cohérent avec status : ACQUIRED implique souvent OWNED_BY / SUBSIDIARY_OF.",
        }


class CompanyAdmin(
    UpdatedAtOrderingMixin,
    HistoryReadabilityMixin,
    SimpleHistoryAdmin,
    ModelAdmin,
    UnfoldImportExportMixin,
):
    """Admin riche : fieldsets pour l'identité + métadonnées + affiliation,
    3 inlines (events / name_history / external_links), filtres data
    quality (logo manquant, sans events), `list_editable` pour basculer
    rapidement le statut sans ouvrir la fiche."""

    form = CompanyAdminForm
    list_display = (
        "logo_thumb",
        "name",
        "country",
        "status_badge",
        "founded_year",
        "closed_year",
        "events_count",
        "status",  # éditable inline
    )
    list_editable = ("status",)
    list_display_links = ("name",)
    list_filter = (
        "status",
        "country",
        "parent_relation",
        CompanyHasLogoFilter,
        CompanyHasEventsFilter,
    )
    search_fields = ("name", "slug")
    list_select_related = ("country", "parent")
    autocomplete_fields = ("country", "parent")
    prepopulated_fields = {"slug": ("name",)}
    inlines = (
        CompanyEventInline,
        CompanyNameHistoryInline,
        CompanyLogoHistoryInline,
        CompanyExternalLinkInline,
    )
    save_on_top = True
    # `"classes": ("tab",)` sur chaque fieldset → Unfold les rend comme
    # sous-onglets de l'onglet "Général", évite le mur de champs vertical
    # sur les studios riches (description multi-paragraphes + logo +
    # affiliation parent/relation).
    fieldsets = (
        (
            "Identité",
            {"fields": ("name", "slug", "description", "logo"), "classes": ("tab",)},
        ),
        (
            "Localisation & dates",
            {
                "fields": ("country", "founded_year", "closed_year", "status"),
                "classes": ("tab",),
            },
        ),
        (
            "Affiliation",
            {
                "fields": ("parent", "parent_relation"),
                "description": "Lie ce studio à sa maison mère (Sony Interactive, Microsoft, etc.). Laisser vide pour les indépendants.",
                "classes": ("tab",),
            },
        ),
    )

    def get_queryset(self, request):
        # Annotation events_count utilisée par la colonne list_display.
        # Pas distinct=True : un Company → N events, pas de produit cartésien.
        return super().get_queryset(request).annotate(_events_count=Count("events"))

    def save_model(self, request, obj, form, change):
        """Soft warnings sur les modifications "destructives" silencieuses :

        1. Slug change sans entrée NameHistory archivée → casse les anciens
           liens /studios/<old>/. CompanyViewSet.get_object fallback sur
           CompanyNameHistory pour le 302 — sans entrée, c'est un 404.
        2. Logo change sans entrée LogoHistory pour préserver l'ancien.
           OverwriteStorage écrase silencieusement le fichier disque ; on
           ne peut pas le récupérer ensuite pour la frise "Évolution".

        N'échec pas — les saves passent, l'admin garde la main pour les
        changements volontaires (correction typo / mauvais upload)."""
        if change and "slug" in form.changed_data:
            old_slug = form.initial.get("slug")
            if old_slug and not CompanyNameHistory.objects.filter(slug=old_slug).exists():
                messages.warning(
                    request,
                    f"Slug changé ({old_slug} → {obj.slug}) sans archive. "
                    f"Les anciens liens /studios/{old_slug}/ vont casser. "
                    f"Ajoute une entrée « Anciens noms » avec le slug "
                    f"« {old_slug} » pour activer la redirection 302.",
                )
        if change and "logo" in form.changed_data:
            # Pas d'entrée LogoHistory créée dans la même édition → l'admin
            # n'a probablement pas pensé à archiver. On l'invite à le faire,
            # mais on accepte le save (cas correction qualité d'image OK).
            has_logo_history = CompanyLogoHistory.objects.filter(company=obj).exists()
            if not has_logo_history:
                messages.warning(
                    request,
                    "Logo modifié — aucune version historique n'est archivée. "
                    "Pour préserver l'ancien dans la frise « Évolution du logo », "
                    "ajoute une entrée « Logos historiques » avec l'ancien "
                    "fichier et ses années de validité.",
                )
        super().save_model(request, obj, form, change)

    @display(description="Logo")
    def logo_thumb(self, obj: Company) -> str:
        return image_thumb(obj.logo, size=36)

    @display(
        description="Statut",
        label={
            "ACTIVE": "success",
            "ACQUIRED": "info",
            "MERGED": "warning",
            "CLOSED": "secondary",
            "DEFUNCT": "danger",
        },
    )
    def status_badge(self, obj: Company) -> str:
        # @display de Unfold rend un badge coloré ; on retourne le tuple
        # (valeur, label_visible) — Unfold matche le label sur la map ci-dessus.
        return obj.status, obj.get_status_display()

    @display(description="Events", ordering="_events_count")
    def events_count(self, obj: Company) -> str:
        count = getattr(obj, "_events_count", 0)
        return str(count) if count else "—"


class CompanyEventAdmin(
    HistoryReadabilityMixin,
    SimpleHistoryAdmin,
    ModelAdmin,
):
    """Page d'admin standalone (en complément de l'inline) : utile pour
    auditer la timeline globale, filtrer par année, etc."""

    list_display = ("company", "year", "kind", "title", "related_company")
    list_filter = ("kind", "year")
    search_fields = ("title", "company__name", "related_company__name")
    autocomplete_fields = ("company", "related_company")
    list_select_related = ("company", "related_company")


class CompanyNameHistoryAdmin(ModelAdmin):
    list_display = ("company", "name", "slug", "valid_from_year", "valid_to_year")
    search_fields = ("name", "slug", "company__name")
    autocomplete_fields = ("company",)
    list_select_related = ("company",)


class CompanyLogoHistoryAdmin(ModelAdmin):
    """Page standalone : audit cross-company des versions de logo + cible
    de l'autocomplete `logo_history` dans CompanyEventInline (DRF admin
    exige search_fields sur la cible pour que l'autocomplete fonctionne)."""

    list_display = ("logo_thumb", "company", "valid_from_year", "valid_to_year", "comment")
    list_filter = ("valid_from_year",)
    search_fields = ("company__name", "comment")
    autocomplete_fields = ("company",)
    list_select_related = ("company",)

    @display(description="Logo")
    def logo_thumb(self, obj):
        return image_thumb(obj.image, size=36)


class CompanyExternalLinkAdmin(
    HistoryReadabilityMixin,
    SimpleHistoryAdmin,
    ModelAdmin,
):
    list_display = ("company", "kind", "url")
    list_filter = ("kind",)
    search_fields = ("company__name", "url")
    autocomplete_fields = ("company",)
    list_select_related = ("company",)
