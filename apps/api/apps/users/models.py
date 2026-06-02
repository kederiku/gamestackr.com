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
