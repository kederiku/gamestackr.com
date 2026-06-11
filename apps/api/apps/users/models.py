from django.conf import settings
from django.db import models

from .consent import DOCUMENT_PRIVACY, DOCUMENT_TERMS


class TermsAcceptance(models.Model):
    """Preuve d'acceptation d'un document légal par un utilisateur (RGPD art. 7).

    Une ligne = une version d'un document acceptée par un user, à un instant T,
    depuis une IP. Capturé activement à l'inscription (case à cocher) et, en
    repli, au login pour les comptes pré-existants quand la version courante
    diffère de la dernière acceptée.

    `on_delete=CASCADE` : la preuve disparaît avec le compte (cohérent avec le
    droit à l'effacement art. 17). Pas de `django-simple-history` ici : cela
    créerait une table d'historique contenant de la donnée liée à l'utilisateur
    qui survivrait à la suppression — exactement ce qu'on veut éviter.
    """

    DOCUMENT_CHOICES = (
        (DOCUMENT_TERMS, "Conditions générales d'utilisation"),
        (DOCUMENT_PRIVACY, "Politique de confidentialité"),
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="terms_acceptances",
    )
    document_type = models.CharField(max_length=20, choices=DOCUMENT_CHOICES)
    version = models.CharField(max_length=20)
    accepted_at = models.DateTimeField(auto_now_add=True)
    # Nullable : la capture serveur-side peut ne pas résoudre l'IP (proxy mal
    # configuré, tests). On garde la preuve même sans IP.
    ip_address = models.GenericIPAddressField(null=True, blank=True)

    class Meta:
        ordering = ("-accepted_at",)
        constraints = (
            models.UniqueConstraint(
                fields=("user", "document_type", "version"),
                name="uniq_user_doc_version",
            ),
        )

    def __str__(self) -> str:
        return f"user={self.user_id} {self.document_type} v{self.version}"


class EmailCode(models.Model):
    """Code à 6 chiffres envoyé par e-mail (vérification de compte, reset mdp).

    Sécurité (OWASP ASVS) : le code n'est JAMAIS stocké en clair (`code_hash` =
    sha256), TTL court, usage unique (`used_at`), essais plafonnés (`attempts`,
    incrément atomique côté service), et l'émission d'un nouveau code invalide
    les précédents du même couple (user, purpose). Toute la logique vit dans
    `users/auth/codes.py` — ce modèle n'est qu'un stockage.

    `on_delete=CASCADE` + pas de simple_history : aucune trace ne survit à la
    suppression du compte (même règle que TermsAcceptance).
    """

    class Purpose(models.TextChoices):
        VERIFY_EMAIL = "VERIFY_EMAIL", "Vérification d'e-mail"
        PASSWORD_RESET = "PASSWORD_RESET", "Réinitialisation de mot de passe"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="email_codes",
    )
    purpose = models.CharField(max_length=20, choices=Purpose.choices)
    code_hash = models.CharField(max_length=64)
    expires_at = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)
    used_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at",)
        indexes = (models.Index(fields=["user", "purpose"]),)

    def __str__(self) -> str:
        return f"user={self.user_id} {self.purpose} (exp {self.expires_at:%H:%M})"


class UserSecurity(models.Model):
    """État de sécurité par utilisateur (OneToOne, créé à la demande).

    `sessions_invalidated_at` : borne de validité des access tokens. La
    blacklist SimpleJWT ne couvre que les refresh — un access déjà émis reste
    valide jusqu'à 15 min après un reset/changement de mot de passe. Ce champ
    permet à l'authentification (cf. `users/auth/cookie_auth.py`) de rejeter
    tout access émis AVANT cet instant → révocation effective immédiate.
    """

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="security",
    )
    sessions_invalidated_at = models.DateTimeField(null=True, blank=True)

    def __str__(self) -> str:
        return f"security user={self.user_id}"


class TOTPDevice(models.Model):
    """Authenticator TOTP (RFC 6238) d'un utilisateur — un seul par compte.

    Le secret base32 est chiffré au repos (Fernet, cf. `users/auth/totp_service`)
    et n'est JAMAIS re-exposé après la confirmation. Activation en deux temps :
    créé non confirmé au setup, `confirmed=True` seulement après validation
    d'un premier code. `last_used_step` porte l'anti-replay : on refuse tout
    code dont le step temporel est ≤ au dernier step accepté.
    """

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="totp_device",
    )
    secret_encrypted = models.CharField(max_length=255)
    confirmed = models.BooleanField(default=False)
    confirmed_at = models.DateTimeField(null=True, blank=True)
    last_used_step = models.BigIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        state = "confirmé" if self.confirmed else "en attente"
        return f"TOTP user={self.user_id} ({state})"


class RecoveryCode(models.Model):
    """Code de récupération 2FA à usage unique (stocké hashé, affiché une fois).

    Lot généré à la confirmation 2FA (ou régénéré sur demande — l'ancien lot
    est alors supprimé). `used_at` rend chaque code à usage strictement unique.
    """

    device = models.ForeignKey(
        TOTPDevice,
        on_delete=models.CASCADE,
        related_name="recovery_codes",
    )
    code_hash = models.CharField(max_length=64)
    used_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"recovery device={self.device_id} {'utilisé' if self.used_at else 'actif'}"
