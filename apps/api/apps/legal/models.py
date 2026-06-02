from django.core.validators import RegexValidator
from django.db import models

_VERSION_VALIDATOR = RegexValidator(
    r"^\d{4}-\d{2}-\d{2}$",
    "Format de version attendu : AAAA-MM-JJ (ex. 2026-06-02).",
)


class LegalDocument(models.Model):
    """Un document légal éditable (confidentialité, mentions, CGU, cookies).

    Le jeu de documents est FIXE (4 `key` connues) : on n'en crée/supprime pas
    via l'admin, on édite leur contenu. `version` est incrémentée manuellement
    pour redemander le consentement (uniquement pour les docs `consent_type`).
    Le corps des sections peut contenir des variables `{{ cle }}` substituées au
    rendu (cf. `LegalVariable` + `render.substitute`).
    """

    KEY_PRIVACY = "privacy"
    KEY_TERMS = "terms"
    KEY_LEGAL_NOTICE = "legal_notice"
    KEY_COOKIES = "cookies"
    KEY_CHOICES = (
        (KEY_PRIVACY, "Politique de confidentialité"),
        (KEY_TERMS, "Conditions générales d'utilisation"),
        (KEY_LEGAL_NOTICE, "Mentions légales"),
        (KEY_COOKIES, "Politique relative aux cookies"),
    )
    CONSENT_CHOICES = (("terms", "CGU"), ("privacy", "Confidentialité"))

    key = models.CharField(max_length=20, unique=True, choices=KEY_CHOICES, editable=False)
    path = models.CharField(max_length=64, help_text="Chemin web (ex. /confidentialite)")
    title = models.CharField(max_length=200)
    description = models.CharField(max_length=300, blank=True, help_text="Meta description SEO.")
    intro = models.TextField(blank=True, help_text="Introduction (Markdown, variables autorisées).")
    version = models.CharField(
        max_length=20,
        validators=[_VERSION_VALIDATOR],
        help_text="Format AAAA-MM-JJ. Incrémenter lors d'une modif substantielle "
        "→ redemande le consentement (uniquement pour CGU / confidentialité).",
    )
    consent_type = models.CharField(
        max_length=20,
        choices=CONSENT_CHOICES,
        blank=True,
        help_text="Lie ce document au consentement RGPD. Vide pour mentions/cookies.",
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("key",)

    def __str__(self) -> str:
        return self.get_key_display()


class LegalSection(models.Model):
    """Section d'un document : ancre stable + titre + corps Markdown."""

    document = models.ForeignKey(LegalDocument, on_delete=models.CASCADE, related_name="sections")
    anchor = models.SlugField(
        max_length=64,
        help_text="Identifiant d'ancre stable (ex. droits, youtube) — sert d'id HTML "
        "et de cible des liens internes. NE PAS changer une ancre liée ailleurs.",
    )
    heading = models.CharField(max_length=200)
    body = models.TextField(
        help_text="Markdown. Variables disponibles : {{ editeur_nom }}, "
        "{{ contact_email }}, {{ duree_logs }}, {{ duree_inactivite }}.",
    )
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ("order", "id")
        constraints = (
            models.UniqueConstraint(fields=("document", "anchor"), name="uniq_doc_anchor"),
        )

    def __str__(self) -> str:
        return f"{self.document.key} · {self.anchor}"


class LegalVariable(models.Model):
    """Variable injectée dans les textes légaux via le token `{{ key }}`.

    Jeu fixe seedé (clé/label non modifiables) ; seule la `value` est éditable
    en admin. Une variable vide est rendue « [à compléter] » sur les pages.
    """

    key = models.SlugField(max_length=50, unique=True, editable=False)
    label = models.CharField(max_length=200)
    value = models.TextField(blank=True)
    help_text = models.CharField(max_length=300, blank=True)

    class Meta:
        ordering = ("key",)

    def __str__(self) -> str:
        return self.key
