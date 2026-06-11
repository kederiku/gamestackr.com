"""Serializers feedback : payloads create-only + validation anti-spam.

Contrat d'erreur côté clients : toute erreur 400 portant la clef `form_token`
se traite uniformément (re-GET du token, attente de l'âge minimal, une seule
re-soumission automatique). Les messages restent génériques — cf. spam.py,
ne pas détailler les mécaniques anti-spam dans le schéma public.
"""

from catalogs.models import Game
from django.conf import settings
from django.core import signing
from rest_framework import serializers
from streaming.models import Video

from .models import CATEGORIES_BY_TARGET, ContactMessage, Report
from .spam import read_form_token_age


class FormTokenMixin(serializers.Serializer):
    # Champs write-only, jamais persistés : poppés dans create(). `website`
    # est le honeypot (vide pour tout client légitime) — la vue court-circuite
    # AVANT validation s'il est rempli, le champ n'existe ici que pour être
    # accepté (et ignoré) par le serializer.
    form_token = serializers.CharField(write_only=True)
    website = serializers.CharField(
        write_only=True, required=False, allow_blank=True, max_length=500
    )

    def validate_form_token(self, value: str) -> str:
        try:
            age = read_form_token_age(value)
        except signing.SignatureExpired as exc:
            raise serializers.ValidationError(
                "Formulaire expiré, merci de réessayer.", code="token_expired"
            ) from exc
        except signing.BadSignature as exc:
            raise serializers.ValidationError(
                "Formulaire invalide, merci de réessayer.", code="token_invalid"
            ) from exc
        if age < settings.FEEDBACK_FORM_TOKEN_MIN_AGE:
            raise serializers.ValidationError(
                "Soumission trop rapide, merci de réessayer.", code="token_too_fast"
            )
        return value

    def create(self, validated_data: dict):
        validated_data.pop("form_token", None)
        validated_data.pop("website", None)
        return super().create(validated_data)


class ContactMessageSerializer(FormTokenMixin, serializers.ModelSerializer):
    """Message envoyé à l'équipe du site via la page contact."""

    class Meta:
        model = ContactMessage
        fields = ("id", "name", "email", "subject", "message", "form_token", "website")
        read_only_fields = ("id",)


class ReportSerializer(FormTokenMixin, serializers.ModelSerializer):
    """Signalement d'une erreur sur une fiche jeu/studio ou d'une vidéo en panne."""

    # Querysets restreints aux objets PUBLIQUEMENT visibles : un PK de jeu
    # dépublié ou de vidéo masquée renvoie le MÊME 400 qu'un PK inexistant —
    # l'endpoint anonyme ne sert pas d'oracle d'existence pour le contenu
    # non publié. (Company n'a pas de notion de brouillon : tout est public.)
    game = serializers.PrimaryKeyRelatedField(
        queryset=Game.objects.published(), required=False, allow_null=True
    )
    video = serializers.PrimaryKeyRelatedField(
        queryset=Video.objects.visible(), required=False, allow_null=True
    )

    class Meta:
        model = Report
        fields = (
            "id",
            "game",
            "company",
            "video",
            "category",
            "message",
            "email",
            "form_token",
            "website",
        )
        read_only_fields = ("id",)

    def validate(self, attrs: dict) -> dict:
        provided = [kind for kind in ("game", "company", "video") if attrs.get(kind) is not None]
        if len(provided) != 1:
            raise serializers.ValidationError(
                "Un signalement vise exactement une cible : game, company ou video."
            )
        if attrs["category"] not in CATEGORIES_BY_TARGET[provided[0]]:
            raise serializers.ValidationError(
                {"category": f"Catégorie invalide pour une cible « {provided[0]} »."}
            )
        if attrs["category"] == Report.Category.OTHER and not attrs.get("message", "").strip():
            raise serializers.ValidationError(
                {"message": "Merci de décrire le problème pour la catégorie « Autre »."}
            )
        return attrs
