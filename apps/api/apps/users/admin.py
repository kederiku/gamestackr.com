"""UserAdmin custom — héritage de DjangoUserAdmin pour préserver toute la
mécanique auth (password forms, fieldsets permissions), + mixin unfold pour le
style, + colonnes/filtres/actions enrichis. AUCUNE migration DB."""

from django.contrib import admin, messages
from django.contrib.auth import get_user_model
from django.contrib.auth.admin import GroupAdmin as DjangoGroupAdmin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin
from django.contrib.auth.models import Group
from unfold.admin import ModelAdmin as UnfoldModelAdmin
from unfold.decorators import display
from unfold.forms import AdminPasswordChangeForm, UserChangeForm, UserCreationForm

from .models import TermsAcceptance, TOTPDevice

User = get_user_model()  # = django.contrib.auth.User (AUTH_USER_MODEL non override)

# Désinscrit les admins par défaut pour les remplacer par notre version stylée.
admin.site.unregister(User)
admin.site.unregister(Group)


@admin.register(User)
class UserAdmin(DjangoUserAdmin, UnfoldModelAdmin):
    """DjangoUserAdmin EN PREMIER dans le MRO : conserve tout son tooling
    (form password hash, fieldsets permissions, add_form vs change_form).
    Le mixin Unfold n'apporte que le style + helpers display."""

    # Formulaires Unfold-styled, sémantique identique aux formulaires Django.
    form = UserChangeForm
    add_form = UserCreationForm
    change_password_form = AdminPasswordChangeForm

    list_display = (
        "username",
        "email",
        "first_name",
        "last_name",
        "show_active",
        "show_staff",
        "date_joined",
        "last_login",
    )
    list_filter = ("is_staff", "is_superuser", "is_active", "groups", "date_joined")
    search_fields = ("username", "email", "first_name", "last_name")
    ordering = ("-date_joined",)
    actions = ("deactivate_selected", "activate_selected")

    @display(description="Actif", boolean=True, ordering="is_active")
    def show_active(self, obj):
        return obj.is_active

    @display(
        description="Staff",
        ordering="is_staff",
        label={True: "info", False: "warning"},
    )
    def show_staff(self, obj):
        # Tuple (key, label) : `label=` choisit la couleur, le 2e élément est le rendu.
        if obj.is_superuser:
            return True, "Superuser"
        if obj.is_staff:
            return True, "Staff"
        return False, "—"

    @admin.action(description="Désactiver les comptes sélectionnés (soft block)")
    def deactivate_selected(self, request, queryset):
        # Soft block : ne supprime PAS le compte (préserve l'historique
        # auth_user_logentry et les FK métier). Empêche juste la connexion.
        updated = queryset.update(is_active=False)
        self.message_user(request, f"{updated} compte(s) désactivé(s).", level=messages.SUCCESS)

    @admin.action(description="Réactiver les comptes sélectionnés")
    def activate_selected(self, request, queryset):
        updated = queryset.update(is_active=True)
        self.message_user(request, f"{updated} compte(s) réactivé(s).", level=messages.SUCCESS)


@admin.register(Group)
class GroupAdmin(DjangoGroupAdmin, UnfoldModelAdmin):
    """Réutilise toute la mécanique GroupAdmin de Django (M2M permissions) +
    style unfold. Aucun ajout fonctionnel — juste l'apparence cohérente."""


@admin.register(TermsAcceptance)
class TermsAcceptanceAdmin(UnfoldModelAdmin):
    """Consultation des preuves de consentement (RGPD art. 7) — lecture seule.

    Sert à prouver qu'un utilisateur a accepté une version donnée d'un document
    légal, et quand. On interdit la création/modification manuelle : ces lignes
    ne doivent être écrites que par le flux applicatif (inscription / login)."""

    list_display = ("user", "document_type", "version", "accepted_at", "ip_address")
    list_filter = ("document_type", "version", "accepted_at")
    search_fields = ("user__username", "user__email")
    ordering = ("-accepted_at",)
    readonly_fields = ("user", "document_type", "version", "accepted_at", "ip_address")

    def has_add_permission(self, request) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False

    def has_delete_permission(self, request, obj=None) -> bool:
        # On ne supprime pas une preuve de consentement à la main : elle ne
        # disparaît qu'avec le compte (CASCADE). Préserve l'intégrité du registre.
        return False


@admin.register(TOTPDevice)
class TOTPDeviceAdmin(UnfoldModelAdmin):
    """État 2FA des comptes — consultation + désactivation de support.

    Le secret chiffré n'est JAMAIS affiché. On autorise la suppression (cas
    support : utilisateur ayant perdu son authenticator ET ses codes de
    secours), mais aucune création/édition manuelle."""

    list_display = ("user", "confirmed", "confirmed_at", "created_at")
    list_filter = ("confirmed",)
    search_fields = ("user__username", "user__email")
    ordering = ("-created_at",)
    readonly_fields = ("user", "confirmed", "confirmed_at", "created_at")
    fields = ("user", "confirmed", "confirmed_at", "created_at")

    def has_add_permission(self, request) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False
