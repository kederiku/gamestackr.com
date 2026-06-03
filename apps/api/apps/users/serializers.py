from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import TermsAcceptance

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    """Serializer de lecture standard (`GET /v1/me/`, réponses d'auth)."""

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
        )
        read_only_fields = fields


class UserUpdateSerializer(serializers.ModelSerializer):
    """Rectification du profil (`PATCH /v1/me/`, RGPD art. 16).

    `username` reste non modifiable (identifiant de connexion). `email` est
    éditable mais SANS re-vérification : la vérification d'e-mail existe à
    l'inscription (double opt-in, cf. `auth.VerifyEmailView`) mais PAS sur la
    modification ici — un e-mail changé via cette route n'est donc pas
    re-vérifié. Il n'existe pas (encore) de reset de mot de passe par e-mail,
    ce qui borne le risque, mais ce flux est à ré-encadrer (re-vérification du
    nouvel e-mail) le jour où un reset par e-mail est ajouté.
    """

    class Meta:
        model = User
        fields = ("first_name", "last_name", "email")

    def validate_email(self, value: str) -> str:
        value = value.strip()
        qs = User.objects.filter(email__iexact=value)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if value and qs.exists():
            raise serializers.ValidationError("Un compte existe déjà avec cet e-mail.")
        return value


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
        value = value.strip()
        # `auth.User.email` n'est pas unique par défaut → unicité imposée ici,
        # insensible à la casse.
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Un compte existe déjà avec cet e-mail.")
        return value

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
