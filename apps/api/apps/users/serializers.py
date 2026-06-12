from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import TermsAcceptance

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    """Serializer de lecture standard (`GET /v1/me/`, réponses d'auth)."""

    two_factor_enabled = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "date_joined",
            "is_staff",
            "two_factor_enabled",
        )
        read_only_fields = fields

    def get_two_factor_enabled(self, user) -> bool:
        device = getattr(user, "totp_device", None)
        return bool(device and device.confirmed)


class UserUpdateSerializer(serializers.ModelSerializer):
    """Rectification du profil (`PATCH /v1/me/`, RGPD art. 16).

    `username` reste non modifiable (identifiant de connexion). **Changer
    l'email exige le mot de passe courant** (`current_password`) : l'email est
    le canal du reset de mot de passe — sans ce garde-fou, un accès temporaire
    à une session suffirait à détourner le compte (changer l'email puis reset
    par e-mail = takeover complet).
    """

    current_password = serializers.CharField(
        write_only=True, required=False, style={"input_type": "password"}
    )

    class Meta:
        model = User
        fields = ("first_name", "last_name", "email", "current_password")

    def validate_email(self, value: str) -> str:
        value = value.strip()
        qs = User.objects.filter(email__iexact=value)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if value and qs.exists():
            raise serializers.ValidationError("Un compte existe déjà avec cet e-mail.")
        return value

    def validate(self, attrs: dict) -> dict:
        new_email = attrs.get("email")
        email_changes = (
            new_email is not None
            and self.instance is not None
            and new_email.lower() != (self.instance.email or "").lower()
        )
        if email_changes:
            password = attrs.get("current_password") or ""
            if not self.instance.check_password(password):
                raise serializers.ValidationError(
                    {"current_password": "Mot de passe requis pour modifier l'e-mail."}
                )
        return attrs

    def update(self, instance, validated_data: dict):
        validated_data.pop("current_password", None)
        return super().update(instance, validated_data)


class UserExportSerializer(serializers.ModelSerializer):
    """Export RGPD du profil (art. 15/20) — exhaustif, sans le hash du mot de passe.

    Inclut `last_login` (que `UserSerializer` omet) : l'export doit refléter
    toutes les données personnelles détenues. Le hash du mot de passe est
    volontairement exclu — ce n'est pas une donnée que la personne a besoin de
    récupérer, et l'exposer serait un risque de sécurité.
    """

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "date_joined",
            "last_login",
            "is_staff",
        )
        read_only_fields = fields


class AccountDeletionSerializer(serializers.Serializer):
    """Confirmation par mot de passe avant suppression (`DELETE /v1/me/`)."""

    password = serializers.CharField(write_only=True, style={"input_type": "password"})


class RegisterSerializer(serializers.ModelSerializer):
    """Inscription publique (`POST /v1/auth/register/`).

    Whitelist stricte : seuls `username`, `email`, `password`, `accept_terms`
    sont acceptés. Ni `is_staff`, ni `is_superuser`, ni `is_active` ne peuvent
    être pilotés par le client → le compte créé est toujours un utilisateur
    standard (cf. `create_user`).
    """

    email = serializers.EmailField(required=True, allow_blank=False)
    password = serializers.CharField(write_only=True, style={"input_type": "password"})
    # Consentement actif obligatoire (RGPD art. 7) — la preuve est enregistrée
    # côté vue (TermsAcceptance) dans la même transaction que la création.
    accept_terms = serializers.BooleanField(write_only=True)

    class Meta:
        model = User
        fields = ("id", "username", "email", "password", "accept_terms")
        read_only_fields = ("id",)

    def validate_email(self, value: str) -> str:
        # ANTI-ÉNUMÉRATION : on ne vérifie PLUS l'unicité ici. Renvoyer « un
        # compte existe déjà » divulgue quelles adresses sont inscrites. La vue
        # (`RegisterView`) gère le doublon en répondant la MÊME réponse générique
        # que le cas nominal, sans rien créer. On se contente de normaliser.
        return value.strip()

    def validate_accept_terms(self, value: bool) -> bool:
        if value is not True:
            raise serializers.ValidationError(
                "Vous devez accepter les CGU et la politique de confidentialité."
            )
        return value

    def validate(self, attrs: dict) -> dict:
        # Validation du mot de passe avec un user transitoire pour activer le
        # `UserAttributeSimilarityValidator` (rejette un mdp trop proche du
        # username/email).
        transient = User(username=attrs.get("username", ""), email=attrs.get("email", ""))
        validate_password(attrs["password"], user=transient)
        return attrs

    def create(self, validated_data: dict) -> User:
        validated_data.pop("accept_terms", None)
        password = validated_data.pop("password")
        # create_user garantit is_staff=False / is_superuser=False (rôle `user`).
        # is_active=False : compte inactif tant que l'e-mail n'est pas vérifié
        # (double opt-in) → impossible de se connecter avant confirmation.
        return User.objects.create_user(password=password, is_active=False, **validated_data)


class VerifyEmailSerializer(serializers.Serializer):
    """Entrée de `POST /v1/auth/verify-email/` — token signé reçu par e-mail."""

    token = serializers.CharField()


class EmailInputSerializer(serializers.Serializer):
    """Entrée de `POST /v1/auth/resend-verification/`."""

    email = serializers.EmailField()


class EmailCodeInputSerializer(serializers.Serializer):
    """Entrée de `POST /v1/auth/verify-email/confirm/` — code à 6 chiffres."""

    email = serializers.EmailField()
    code = serializers.CharField(min_length=6, max_length=6)


class PasswordResetConfirmSerializer(serializers.Serializer):
    """Entrée de `POST /v1/auth/password/reset/confirm/`."""

    email = serializers.EmailField()
    code = serializers.CharField(min_length=6, max_length=6)
    new_password = serializers.CharField(write_only=True, style={"input_type": "password"})


class PasswordChangeSerializer(serializers.Serializer):
    """Entrée de `POST /v1/auth/password/change/` (connecté)."""

    current_password = serializers.CharField(write_only=True, style={"input_type": "password"})
    new_password = serializers.CharField(write_only=True, style={"input_type": "password"})

    def validate(self, attrs: dict) -> dict:
        user = self.context["request"].user
        if not user.check_password(attrs["current_password"]):
            raise serializers.ValidationError(
                {"current_password": "Mot de passe actuel incorrect."}
            )
        validate_password(attrs["new_password"], user=user)
        return attrs


class TwoFactorCodeSerializer(serializers.Serializer):
    """Entrée de `POST /v1/auth/2fa/confirm/` — premier code TOTP + mot de passe.

    Le mot de passe est exigé pour ACTIVER la 2FA : sans cette réauthentification,
    une session volée pourrait activer un authenticator contrôlé par l'attaquant
    et verrouiller le propriétaire du compte (symétrique de la désactivation)."""

    code = serializers.CharField(min_length=6, max_length=6)
    password = serializers.CharField(write_only=True, style={"input_type": "password"})


class TwoFactorDisableSerializer(serializers.Serializer):
    """Entrée de `POST /v1/auth/2fa/disable/` et `2fa/recovery-codes/regenerate/`.

    Réauthentification complète exigée (mot de passe + code TOTP ou recovery) :
    une session volée ne suffit pas à désactiver le second facteur (anti-downgrade).
    """

    password = serializers.CharField(write_only=True, style={"input_type": "password"})
    code = serializers.CharField(required=False, allow_blank=True, max_length=12)
    # Codes de récupération : 16 hex en 4 groupes séparés de tirets (~19 car).
    recovery_code = serializers.CharField(required=False, allow_blank=True, max_length=25)

    def validate(self, attrs: dict) -> dict:
        if not (attrs.get("code") or "").strip() and not (attrs.get("recovery_code") or "").strip():
            raise serializers.ValidationError({"code": "Code TOTP ou code de récupération requis."})
        return attrs


class TwoFactorLoginSerializer(serializers.Serializer):
    """Entrée de `POST /v1/auth/2fa/login/` — complète un login en attente de 2FA.

    `mode` pilote la forme de la réponse : `web` → cookies httpOnly,
    `bearer` → paire access/refresh dans le body (mobile).
    """

    pending_token = serializers.CharField()
    code = serializers.CharField(required=False, allow_blank=True, max_length=12)
    # Codes de récupération : 16 hex en 4 groupes séparés de tirets (~19 car).
    recovery_code = serializers.CharField(required=False, allow_blank=True, max_length=25)
    mode = serializers.ChoiceField(choices=("web", "bearer"))

    def validate(self, attrs: dict) -> dict:
        if not (attrs.get("code") or "").strip() and not (attrs.get("recovery_code") or "").strip():
            raise serializers.ValidationError({"code": "Code TOTP ou code de récupération requis."})
        return attrs


class TermsAcceptanceSerializer(serializers.ModelSerializer):
    """Lecture d'une acceptation (réutilisé dans l'export)."""

    class Meta:
        model = TermsAcceptance
        fields = ("document_type", "version", "accepted_at")
        read_only_fields = fields


class TermsAcceptanceInputSerializer(serializers.Serializer):
    """Entrée de `POST /v1/me/terms-acceptance/`.

    Par défaut, `version` est la version courante du document — le client peut
    se contenter d'envoyer `document_type`.
    """

    document_type = serializers.ChoiceField(choices=TermsAcceptance.DOCUMENT_CHOICES)
    version = serializers.CharField(required=False, max_length=20)

    def validate(self, attrs: dict) -> dict:
        if not attrs.get("version"):
            from .services import get_current_consent_versions

            attrs["version"] = get_current_consent_versions().get(attrs["document_type"], "")
        # Jamais de preuve d'acceptation sans version traçable (doc légal absent
        # de la base → erreur explicite plutôt qu'une ligne avec version="").
        if not attrs.get("version"):
            raise serializers.ValidationError(
                {"version": "Aucune version courante pour ce document."}
            )
        return attrs
