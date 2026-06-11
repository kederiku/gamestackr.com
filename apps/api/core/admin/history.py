"""Mixin partagé pour rendre l'historique django-simple-history réellement
lisible dans l'admin. Ajoute :

- Une colonne « Résumé » dans la liste des versions qui affiche d'un coup d'œil
  les champs modifiés entre la version courante et la précédente, plutôt que
  d'obliger l'admin à cliquer sur chaque version.
- Une colonne « Raison » qui expose `history_change_reason` (sinon invisible).
- Un champ `change_reason` rendu via template (PAS via ModelForm, pour éviter
  l'invariant Django qui exige que tous les fields soient des colonnes du
  modèle). Lu côté serveur depuis `request.POST` dans `save_model`.
- Un encart Avant/Après sur le form d'une version historique : seuls les champs
  modifiés s'affichent, FK résolues en `__str__()`, choices résolues en label.

À combiner avec `simple_history.admin.SimpleHistoryAdmin` et `unfold.admin.ModelAdmin`.
"""

from django.core.exceptions import FieldDoesNotExist
from django.utils.html import format_html
from django.utils.safestring import mark_safe


def _format_field_value(model, field_name: str, value):
    """Résout une valeur historique en libellé humain.

    - FK (many_to_one) : `obj.__str__()` ou « #id (supprimé) » si introuvable
    - Choices (TextChoices) : label, pas le code stocké
    - None / chaîne vide : « — »
    - Autres : valeur brute (str)
    """
    if value in (None, ""):
        return "—"
    try:
        field = model._meta.get_field(field_name)
    except FieldDoesNotExist:
        return str(value)

    if field.is_relation and field.many_to_one:
        try:
            related = field.related_model.objects.get(pk=value)
            return str(related)
        except field.related_model.DoesNotExist:
            return f"#{value} (supprimé)"

    # TextChoices / choices définis sur le field : on remonte le label.
    choices = getattr(field, "choices", None)
    if choices:
        for code, label in choices:
            if str(code) == str(value):
                return str(label)

    return str(value)


class HistoryReadabilityMixin:
    """Mix-in à appliquer SUR un admin qui hérite déjà de SimpleHistoryAdmin.

    Le mixin vient AVANT `SimpleHistoryAdmin` dans la MRO pour que ses
    `history_list_display` / `get_form` / `save_model` / `history_form_view`
    priment.
    """

    history_list_display = ("change_summary", "show_change_reason")
    history_form_template = "simple_history/object_history_form_unfold.html"
    # Template injecté en bas du change form (cf. unfold ModelAdmin attrs).
    # Rend un <input name="change_reason"> qui sera lu par save_model().
    change_form_after_template = "admin/_change_reason_input.html"

    # ---------- Colonnes additionnelles dans la liste des versions ----------

    def change_summary(self, obj):
        """Résumé compact des champs modifiés (utilisé par history_list_display).

        `obj` est ici une instance Historical* (ex: HistoricalGame).
        On compare avec `prev_record` pour produire « name, status, +2 ».
        """
        # mark_safe : HTML 100 % statique (aucune interpolation) — format_html
        # sans args est déprécié depuis Django 6.0.
        if obj.history_type == "+":
            return mark_safe(
                '<span style="background:#16a34a22;color:#16a34a;padding:2px 8px;'
                'border-radius:4px;font-size:.85em">✦ Création</span>'
            )
        if obj.history_type == "-":
            return mark_safe(
                '<span style="background:#dc262622;color:#dc2626;padding:2px 8px;'
                'border-radius:4px;font-size:.85em">🗑 Suppression</span>'
            )
        prev = obj.prev_record
        if prev is None:
            return "—"
        delta = obj.diff_against(prev)
        if not delta.changes:
            return mark_safe('<span style="color:#71717a;font-size:.85em">✏ (aucun champ)</span>')
        fields = [c.field for c in delta.changes]
        head, rest = fields[:3], fields[3:]
        suffix = f" +{len(rest)}" if rest else ""
        return format_html(
            '<span title="{tooltip}">✏ {summary}{suffix}</span>',
            tooltip=", ".join(fields),
            summary=", ".join(head),
            suffix=suffix,
        )

    change_summary.short_description = "Résumé"

    def show_change_reason(self, obj):
        return obj.history_change_reason or "—"

    show_change_reason.short_description = "Raison"

    # ---------- Champ « Raison » dans le form d'édition ----------

    def save_model(self, request, obj, form, change):
        """Capture la raison saisie pour qu'elle soit persistée dans
        `history_change_reason` par le signal post_save de simple_history.

        On lit DIRECTEMENT depuis `request.POST["change_reason"]` plutôt que
        depuis le form, car `change_reason` n'est pas un champ du ModelForm
        (cf. docstring de la classe : injecter un field non-modèle dans un
        ModelForm casse `modelform_factory` qui valide les noms contre les
        colonnes du modèle). L'`<input>` est rendu par
        `change_form_after_template`.

        simple_history détecte l'attribut `_change_reason` (private convention)
        sur l'instance avant `save()` et le copie sur la nouvelle entrée
        Historical* créée.
        """
        reason = (request.POST.get("change_reason") or "").strip()
        if reason:
            obj._change_reason = reason[:100]  # cohérent avec history_change_reason max_length
        super().save_model(request, obj, form, change)

    # ---------- Diff Avant/Après sur la page d'une version ----------

    def history_form_view(self, request, object_id, version_id, extra_context=None):
        """Pré-calcule la diff lisible pour le template
        `object_history_form_unfold.html` :

        - `diff_changes` : liste de dicts {field, old, new} avec FK et choices
          résolues. Vide si aucun changement (création / suppression).
        - `is_creation`, `is_deletion` : booleens pour afficher un encart adapté
          plutôt qu'un tableau vide.
        - `history_user_label`, `history_change_reason_value` : pour l'en-tête
          de l'encart (« modifié par X — raison Y »).

        Faire le calcul ici (pas dans le template) garde la logique testable
        et le template purement présentationnel.
        """
        history_obj = self.model.history.get(history_id=version_id)
        prev = history_obj.prev_record

        diff_changes = []
        if prev is not None and history_obj.history_type == "~":
            delta = history_obj.diff_against(prev)
            for change in delta.changes:
                diff_changes.append(
                    {
                        "field": change.field,
                        "old": _format_field_value(self.model, change.field, change.old),
                        "new": _format_field_value(self.model, change.field, change.new),
                    }
                )

        history_user = history_obj.history_user
        extra_context = {
            **(extra_context or {}),
            "diff_changes": diff_changes,
            "is_creation": history_obj.history_type == "+",
            "is_deletion": history_obj.history_type == "-",
            "history_user_label": history_user.get_username() if history_user else "système",
            "history_change_reason_value": history_obj.history_change_reason or "",
        }
        return super().history_form_view(request, object_id, version_id, extra_context)
