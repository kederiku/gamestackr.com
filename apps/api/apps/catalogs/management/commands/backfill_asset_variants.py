"""Régénère les variantes WebP + blurhash pour tous les Assets existants.

À lancer une fois après le déploiement de la migration 0003 (qui ajoute les
champs width/height/blurhash/variants_generated_at) pour rattraper les assets
uploadés avant que le pipeline soit en place.

Usage :
    python manage.py backfill_asset_variants                # assets non traités (regen complet)
    python manage.py backfill_asset_variants --force        # tous, regen complet
    python manage.py backfill_asset_variants --reindex-only # rescan storage pour peupler
                                                            # `variants_available` (post-migration)
    python manage.py backfill_asset_variants --dry-run      # affiche ce qui serait fait
"""

from catalogs import image_processing
from catalogs.image_processing import ASSET_VARIANT_FORMATS, ASSET_VARIANT_WIDTHS, variant_path
from catalogs.models import Asset, asset_storage
from django.core.management.base import BaseCommand
from django.utils import timezone
from PIL import Image as PILImage


class Command(BaseCommand):
    help = "Régénère les variantes WebP + blurhash pour les Assets existants."

    def add_arguments(self, parser):
        parser.add_argument(
            "--force",
            action="store_true",
            help="Régénère même les assets déjà traités (variants_generated_at non null).",
        )
        parser.add_argument(
            "--reindex-only",
            action="store_true",
            help=(
                "Ne régénère pas via Pillow ; rescan le storage pour peupler "
                "`variants_available` à partir des fichiers déjà présents. "
                "À lancer une fois après la migration ajoutant ce champ."
            ),
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="N'écrit rien, affiche juste ce qui serait fait.",
        )

    def handle(
        self,
        *args,
        force: bool = False,
        reindex_only: bool = False,
        dry_run: bool = False,
        **kwargs,
    ) -> None:
        if reindex_only:
            qs = Asset.objects.filter(variants_generated_at__isnull=False)
            action_label = "réindex"
        elif force:
            qs = Asset.objects.all()
            action_label = "régen"
        else:
            qs = Asset.objects.filter(variants_generated_at__isnull=True)
            action_label = "régen"

        total = qs.count()
        if total == 0:
            self.stdout.write(self.style.SUCCESS("Aucun asset à traiter."))
            return

        self.stdout.write(
            f"{action_label.capitalize()} de {total} asset(s){' (dry-run)' if dry_run else ''}..."
        )
        ok = 0
        errors = 0
        for asset in qs.iterator():
            try:
                if not asset.image or not asset_storage.exists(asset.image.name):
                    self.stdout.write(self.style.WARNING(f"  skip {asset.pk} : fichier manquant"))
                    continue
                if dry_run:
                    self.stdout.write(f"  [dry] {asset.pk} {asset.image.name}")
                    ok += 1
                    continue
                if reindex_only:
                    self._reindex(asset)
                else:
                    self._process(asset)
                ok += 1
                self.stdout.write(f"  ✓ {asset.pk} {asset.image.name}")
            except Exception as exc:
                errors += 1
                self.stderr.write(self.style.ERROR(f"  ✗ {asset.pk} : {exc}"))

        msg = f"Traités : {ok}/{total} (erreurs : {errors})"
        self.stdout.write(self.style.SUCCESS(msg) if errors == 0 else self.style.WARNING(msg))

    def _reindex(self, asset: Asset) -> None:
        # Rescan storage : on stat chaque (format, width) et on enregistre la
        # liste des largeurs présentes. Coût : N×M HEAD calls une seule fois,
        # vs à chaque request avant ce fix.
        available: dict[str, list[int]] = {}
        for fmt in ASSET_VARIANT_FORMATS:
            widths = [
                w
                for w in ASSET_VARIANT_WIDTHS
                if asset_storage.exists(variant_path(asset.image.name, w, fmt))
            ]
            if widths:
                available[fmt] = widths
        Asset.objects.filter(pk=asset.pk).update(variants_available=available)

    def _process(self, asset: Asset) -> None:
        # Nettoie les anciennes variantes pour éviter les inconsistances
        # (ex : qualité changée, largeurs changées entre deux runs).
        image_processing.delete_variants_for(asset.image.name, asset_storage)
        with (
            asset_storage.open(asset.image.name, "rb") as fp,
            PILImage.open(fp) as pil,
        ):
            pil.load()
            width, height = pil.size
            generated = image_processing.generate_variants(pil, asset.image.name, asset_storage)
            hash_ = image_processing.compute_blurhash(pil)
        variants_available = {
            fmt: sorted(widths.keys()) for fmt, widths in generated.items() if widths
        }
        Asset.objects.filter(pk=asset.pk).update(
            width=width,
            height=height,
            blurhash=hash_,
            variants_available=variants_available,
            variants_generated_at=timezone.now(),
        )
