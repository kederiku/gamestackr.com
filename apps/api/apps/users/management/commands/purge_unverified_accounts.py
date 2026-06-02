"""Supprime les comptes jamais vérifiés (double opt-in non confirmé).

À l'inscription, un compte est créé `is_active=False` et n'est activé qu'après
clic sur le lien de vérification d'e-mail. Les comptes qui ne sont jamais
vérifiés s'accumulent → minimisation RGPD : on purge ceux plus vieux que N jours.

À planifier en cron sur o2switch (cf. deploy/o2switch/README.md), par ex.
quotidiennement :
    python manage.py purge_unverified_accounts
"""

from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone

User = get_user_model()

DEFAULT_DAYS = 7


class Command(BaseCommand):
    help = "Supprime les comptes non vérifiés (is_active=False) plus vieux que --days jours."

    def add_arguments(self, parser) -> None:
        parser.add_argument(
            "--days",
            type=int,
            default=DEFAULT_DAYS,
            help=f"Âge minimal en jours avant suppression (défaut : {DEFAULT_DAYS}).",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="N'effectue aucune suppression, affiche seulement le nombre concerné.",
        )

    def handle(self, *args, **options) -> None:
        days: int = options["days"]
        cutoff = timezone.now() - timedelta(days=days)
        # Uniquement les comptes non activés (= e-mail jamais vérifié). On exclut
        # explicitement staff/superuser par sécurité (jamais créés via register).
        qs = User.objects.filter(
            is_active=False,
            is_staff=False,
            is_superuser=False,
            date_joined__lt=cutoff,
        )
        count = qs.count()

        if options["dry_run"]:
            self.stdout.write(
                f"[dry-run] {count} compte(s) non vérifié(s) > {days} j seraient supprimés."
            )
            return

        qs.delete()
        self.stdout.write(
            self.style.SUCCESS(f"{count} compte(s) non vérifié(s) > {days} j supprimé(s).")
        )
