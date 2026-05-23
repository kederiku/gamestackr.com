"""Mixins partagés pour les ModelAdmin du projet."""

from import_export.admin import ImportExportModelAdmin
from unfold.contrib.import_export.forms import ExportForm, ImportForm


class UpdatedAtOrderingMixin:
    """Ordonne le changelist par `updated_at` desc — la dernière modif en haut.

    `ModelAdmin.ordering` prime sur `Model.Meta.ordering`, donc on écrase
    l'ordre métier (ex: `Game.Meta.ordering = ("name",)`) côté admin sans
    affecter l'API publique. Affecte aussi l'ordre des résultats autocomplete
    : utile en pratique car l'admin retourne souvent vers les enregistrements
    récemment édités.

    À n'appliquer qu'aux modèles qui héritent de TimeStampedModel."""

    ordering = ("-updated_at",)


class ExtraOnCreateOnlyInline:
    """Mixin pour TabularInline / StackedInline : 1 ligne vide en CRÉATION
    (pour avoir un point de départ visible), 0 ligne vide en ÉDITION.

    Évite le bug typique : avec `extra=1` constant, les selects (role, type, …)
    de la ligne vide reçoivent un default value côté HTML, le formset croit
    qu'elle est partiellement remplie au save, et exige les champs manquants
    → erreur de validation alors que l'admin ne voulait rien ajouter.

    À utiliser AVANT `TabularInline` dans la MRO :
        class MyInline(ExtraOnCreateOnlyInline, TabularInline): ...
    """

    def get_extra(self, request, obj=None, **kwargs):
        # `obj is None` → page d'ajout du parent. Sinon → page d'édition.
        return 1 if obj is None else 0


class UnfoldImportExportMixin(ImportExportModelAdmin):
    """Apporte l'import/export CSV/XLSX/JSON avec les forms stylées unfold.

    À utiliser dans la MRO APRÈS `unfold.admin.ModelAdmin` (sinon les templates
    import_export ne reçoivent pas le style unfold). Réservé aux tables
    « lookup » (taxonomies, pays...) où l'import bulk depuis une feuille
    Google a du sens — éviter sur Game/Asset où la validation métier est
    trop riche pour un round-trip CSV."""

    import_form_class = ImportForm
    export_form_class = ExportForm
