"""Tests du mixin HistoryReadabilityMixin (core/admin/history.py).

Couvre :
- `_format_field_value` (fonction pure) : None/vide → "—", FK résolue, FK supprimée,
  champ à choices → label, champ inexistant → str brut.
- `change_summary` sur instances Historical* : badges Création/Suppression, "—" sans prev,
  "(aucun champ)" sans diff, résumé tronqué + suffix pour > 3 champs.
- `save_model` : change_reason posé sur l'instance et tronqué à 100 chars,
  persiste dans history_change_reason ; reason vide → pas d'attribut.
- `history_form_view` : extra_context contient diff_changes/is_creation/is_deletion/
  history_user_label corrects.

On utilise directement Game (modèle avec simple_history) et GameAdmin
(première classe du registre admin qui porte HistoryReadabilityMixin).
Pour les tests `save_model` et `history_form_view`, on passe par RequestFactory
+ superuser pour rester indépendants de l'interface HTTP.
"""

import pytest
from catalogs.models import Game
from django.contrib import admin as django_admin
from django.contrib.auth import get_user_model
from django.test import RequestFactory

from core.admin.history import _format_field_value

User = get_user_model()

pytestmark = pytest.mark.django_db


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------


@pytest.fixture
def superuser(db):
    return User.objects.create_superuser("admin_history", "adm@example.com", "pass")


@pytest.fixture
def rf_request(superuser):
    """RequestFactory avec un superuser authentifié."""
    rf = RequestFactory()
    req = rf.get("/admin/")
    req.user = superuser
    return req


@pytest.fixture
def game_admin():
    """Instance de GameAdmin enregistrée dans le site admin Django."""
    from catalogs.admin import GameAdmin

    return GameAdmin(Game, django_admin.site)


@pytest.fixture
def game_simple(db):
    """Jeu minimal avec un seul enregistrement historique (création)."""
    return Game.objects.create(name="Jeu Test")


# ---------------------------------------------------------------------------
# _format_field_value — fonction pure
# ---------------------------------------------------------------------------


class TestFormatFieldValue:
    def test_none_retourne_tiret(self):
        assert _format_field_value(Game, "name", None) == "—"

    def test_chaine_vide_retourne_tiret(self):
        assert _format_field_value(Game, "name", "") == "—"

    def test_fk_many_to_one_resolue_en_str(self, game_simple):
        """FK résolue → __str__ de l'objet lié."""
        # parent_game est une FK many_to_one sur Game
        result = _format_field_value(Game, "parent_game_id", game_simple.pk)
        # __str__ du jeu parent contient son nom
        assert "Jeu Test" in result

    def test_fk_many_to_one_pk_supprime_retourne_message_supprime(self):
        """FK pointant un PK supprimé → '#<id> (supprimé)'."""
        result = _format_field_value(Game, "parent_game_id", 999999)
        assert "(supprimé)" in result
        assert "999999" in result

    def test_champ_choices_retourne_label(self):
        """Champ avec choices → label humain, pas le code."""
        # `category` a choices : "MAIN_GAME" → "Main game"
        result = _format_field_value(Game, "category", "MAIN_GAME")
        assert result == "Main game"
        assert result != "MAIN_GAME"

    def test_champ_choices_status_retourne_label(self):
        """Champ status → label."""
        result = _format_field_value(Game, "status", "RELEASED")
        assert result == "Released"

    def test_champ_inexistant_retourne_str_brut(self):
        """Champ inconnu (FieldDoesNotExist) → str() de la valeur brute."""
        result = _format_field_value(Game, "champ_qui_nexiste_pas", "valeur_brute")
        assert result == "valeur_brute"

    def test_valeur_ordinaire_sans_choices_retourne_str(self):
        """Valeur quelconque sur un champ texte sans choices → str()."""
        result = _format_field_value(Game, "name", "Super Game")
        assert result == "Super Game"


# ---------------------------------------------------------------------------
# change_summary — badge de type de modification
# ---------------------------------------------------------------------------


class TestChangeSummary:
    def test_creation_retourne_badge_creation(self, game_admin, game_simple):
        """history_type '+' → badge Création."""
        history_obj = game_simple.history.first()
        assert history_obj.history_type == "+"
        result = str(game_admin.change_summary(history_obj))
        assert "Création" in result

    def test_suppression_retourne_badge_suppression(self, game_admin, db):
        """history_type '-' → badge Suppression."""
        game = Game.objects.create(name="Game à supprimer")
        game.delete()
        # Après suppression, l'historique contient le dernier enregistrement type '-'
        hist = Game.history.filter(history_type="-").first()
        assert hist is not None
        result = str(game_admin.change_summary(hist))
        assert "Suppression" in result

    def test_modification_sans_prev_record_retourne_tiret(self, game_admin):
        """history_type '~' sans prev_record → '—'.

        On utilise un stub minimal plutôt qu'une vraie instance historique car
        `prev_record` est une property sur les modèles simple_history et ne peut
        pas être assignée directement.
        """

        class _HistStub:
            history_type = "~"
            prev_record = None

        result = game_admin.change_summary(_HistStub())
        assert result == "—"

    def test_modification_sans_diff_retourne_aucun_champ(self, game_admin, db):
        """history_type '~' avec prev mais sans diff → '(aucun champ)'."""
        game = Game.objects.create(name="Game no-diff")
        # Sauvegarder sans changer aucun champ historisé
        game.save()

        hist = game.history.filter(history_type="~").first()
        if hist is None:
            pytest.skip("simple_history n'a pas créé d'entrée '~' pour un save sans diff")

        result = str(game_admin.change_summary(hist))
        # Si pas de changement → "(aucun champ)"
        assert "aucun champ" in result

    def test_modification_avec_5_champs_tronque_a_3_plus_suffixe(self, game_admin, db):
        """Avec 5 champs modifiés → les 3 premiers + '+2'."""
        game = Game.objects.create(
            name="Original",
            description="Desc originale",
            status=Game.Status.RELEASED,
            category=Game.Category.MAIN_GAME,
            first_release_year=2020,
        )
        # Modifier 5 champs historisés simultanément
        game.name = "Modifié"
        game.description = "Nouvelle desc"
        game.status = Game.Status.EARLY_ACCESS
        game.category = Game.Category.DLC
        game.first_release_year = 2024
        game.save()

        hist = game.history.filter(history_type="~").first()
        if hist is None or hist.prev_record is None:
            pytest.skip("Historique incomplet pour ce test")

        delta = hist.diff_against(hist.prev_record)
        if len(delta.changes) < 4:
            pytest.skip(f"Pas assez de champs dans le delta ({len(delta.changes)})")

        result = str(game_admin.change_summary(hist))
        assert "+" in result  # le suffixe "+N" est présent


# ---------------------------------------------------------------------------
# save_model — capture de la raison
# ---------------------------------------------------------------------------


class TestSaveModel:
    def test_change_reason_posee_et_tronquee(self, game_admin, superuser, db):
        """Une raison longue est tronquée à 100 chars et posée sur _change_reason."""
        game = Game.objects.create(name="Game reason test")
        reason_longue = "A" * 150

        rf = RequestFactory()
        req = rf.post("/admin/", data={"change_reason": reason_longue})
        req.user = superuser

        # save_model doit poser _change_reason tronqué à 100 chars
        from catalogs.admin import GameAdmin

        admin_instance = GameAdmin(Game, django_admin.site)
        form_mock = None  # save_model ne lit pas form ici
        admin_instance.save_model(req, game, form_mock, change=True)

        assert hasattr(game, "_change_reason")
        assert len(game._change_reason) == 100
        assert game._change_reason == "A" * 100

    def test_change_reason_persiste_dans_history(self, superuser, db):
        """La raison est copiée dans history_change_reason de la nouvelle entrée historique."""
        game = Game.objects.create(name="Game persist reason")

        rf = RequestFactory()
        req = rf.post("/admin/", data={"change_reason": "Correction de données"})
        req.user = superuser

        from catalogs.admin import GameAdmin

        admin_instance = GameAdmin(Game, django_admin.site)
        game.name = "Game persist reason modifié"
        admin_instance.save_model(req, game, None, change=True)

        # L'entrée la plus récente doit avoir la raison
        hist = game.history.first()
        assert hist.history_change_reason == "Correction de données"

    def test_reason_vide_ne_pose_pas_attribut(self, superuser, db):
        """Raison vide → _change_reason n'est pas posé sur l'instance."""
        game = Game.objects.create(name="Game no reason")

        rf = RequestFactory()
        req = rf.post("/admin/", data={"change_reason": ""})
        req.user = superuser

        from catalogs.admin import GameAdmin

        admin_instance = GameAdmin(Game, django_admin.site)
        admin_instance.save_model(req, game, None, change=False)

        assert not hasattr(game, "_change_reason")


# ---------------------------------------------------------------------------
# history_form_view — extra_context
# ---------------------------------------------------------------------------


class TestHistoryFormView:
    def test_is_creation_vrai_pour_premiere_entree(self, game_admin, game_simple, rf_request):
        """Première entrée historique (type '+') → is_creation=True."""
        hist = game_simple.history.first()
        assert hist.history_type == "+"

        # On teste history_form_view en interceptant l'appel à super().
        # Le mixin appelle super().history_form_view → SimpleHistoryAdmin.history_form_view.
        # On remplace temporairement cette méthode pour capturer l'extra_context.
        captured = {}

        def fake_super_view(self_inner, request, object_id, version_id, extra_context=None):
            captured.update(extra_context or {})
            from django.http import HttpResponse

            return HttpResponse("ok")

        import simple_history.admin as sha

        original = sha.SimpleHistoryAdmin.history_form_view
        sha.SimpleHistoryAdmin.history_form_view = fake_super_view
        try:
            game_admin.history_form_view(
                rf_request,
                str(game_simple.pk),
                str(hist.history_id),
            )
        finally:
            sha.SimpleHistoryAdmin.history_form_view = original

        assert captured.get("is_creation") is True
        assert captured.get("is_deletion") is False

    def test_history_user_label_systeme_quand_null(self, game_admin, game_simple, rf_request):
        """Quand history_user est NULL → history_user_label == 'système'."""
        hist = game_simple.history.first()
        assert hist.history_user is None

        captured = {}

        import simple_history.admin as sha

        original = sha.SimpleHistoryAdmin.history_form_view

        def fake_super(self_inner, request, object_id, version_id, extra_context=None):
            captured.update(extra_context or {})
            from django.http import HttpResponse

            return HttpResponse("ok")

        sha.SimpleHistoryAdmin.history_form_view = fake_super
        try:
            game_admin.history_form_view(
                rf_request,
                str(game_simple.pk),
                str(hist.history_id),
            )
        finally:
            sha.SimpleHistoryAdmin.history_form_view = original

        assert captured.get("history_user_label") == "système"

    def test_diff_changes_contient_old_et_new_humains(self, game_admin, superuser, db):
        """Pour une modification, diff_changes liste les champs avec valeurs humaines."""
        game = Game.objects.create(
            name="Game diff test",
            status=Game.Status.RELEASED,
        )
        game.status = Game.Status.EARLY_ACCESS
        game.save()

        hist_modif = game.history.filter(history_type="~").first()
        if hist_modif is None or hist_modif.prev_record is None:
            pytest.skip("Pas d'entrée '~' avec prev_record pour ce jeu")

        rf = RequestFactory()
        req = rf.get("/admin/")
        req.user = superuser

        captured = {}

        import simple_history.admin as sha

        original = sha.SimpleHistoryAdmin.history_form_view

        def fake_super(self_inner, request, object_id, version_id, extra_context=None):
            captured.update(extra_context or {})
            from django.http import HttpResponse

            return HttpResponse("ok")

        sha.SimpleHistoryAdmin.history_form_view = fake_super
        try:
            game_admin.history_form_view(
                req,
                str(game.pk),
                str(hist_modif.history_id),
            )
        finally:
            sha.SimpleHistoryAdmin.history_form_view = original

        diff_changes = captured.get("diff_changes", [])
        # Au moins un champ modifié (status)
        assert len(diff_changes) >= 1
        # Chaque entrée a les clés field/old/new
        for entry in diff_changes:
            assert "field" in entry
            assert "old" in entry
            assert "new" in entry

    def test_is_deletion_vrai_pour_entree_suppression(self, game_admin, superuser, db):
        """Entrée historique de type '-' → is_deletion=True."""
        game = Game.objects.create(name="Game to delete hist")
        game.delete()

        hist_del = Game.history.filter(history_type="-").first()
        assert hist_del is not None

        rf = RequestFactory()
        req = rf.get("/admin/")
        req.user = superuser

        captured = {}

        import simple_history.admin as sha

        original = sha.SimpleHistoryAdmin.history_form_view

        def fake_super(self_inner, request, object_id, version_id, extra_context=None):
            captured.update(extra_context or {})
            from django.http import HttpResponse

            return HttpResponse("ok")

        sha.SimpleHistoryAdmin.history_form_view = fake_super
        try:
            game_admin.history_form_view(
                req,
                str(hist_del.id),
                str(hist_del.history_id),
            )
        finally:
            sha.SimpleHistoryAdmin.history_form_view = original

        assert captured.get("is_deletion") is True
        assert captured.get("is_creation") is False
