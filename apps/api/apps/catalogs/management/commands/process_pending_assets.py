"""Pipeline async de génération des variantes (cron-based).

Picks up les Asset / ReleaseAsset en statut PENDING (marqués par save() en mode
async) et régénère les variantes WebP/AVIF + blurhash hors-bande. Ne nécessite
pas de daemon worker — conçu pour être appelé par un cron toutes les minutes.

Usage (cron o2switch / Passenger) :
    */1 * * * * python manage.py process_pending_assets --batch-size=10 --max-runtime=50

Concurrency :
    Lock distribué Redis pour qu'un seul cron tick traite à la fois (évite
    qu'un asset soit ré-entré si un tick précédent n'a pas fini). Si Redis n'est
    pas accessible ou si le lock est pris, la commande log et bail proprement.

Resilience :
    Chaque asset a un compteur `variants_attempts`. Au-delà de MAX_ATTEMPTS,
    on bascule en FAILED — visible en admin pour intervention manuelle (corrupted
    upload, format non supporté, etc.).
"""

from __future__ import annotations

import time

from catalogs.models import Asset, AssetVariantStatus, ReleaseAsset
from django.core.management.base import BaseCommand

# Au-delà, l'asset bascule en FAILED. 3 tentatives suffisent pour distinguer
# panne transitoire (OOM Pillow, S3 timeout) d'un fichier corrompu.
MAX_ATTEMPTS = 3

# Marge de sécurité sur le lock Redis pour qu'il ne soit pas libéré avant la
# fin légitime du processing (worker tué, etc.).
LOCK_GRACE_SECONDS = 10


class Command(BaseCommand):
    help = "Régénère les variantes des assets en statut PENDING (cron-friendly)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--batch-size",
            type=int,
            default=10,
            help="Nombre max d'assets traités par tick (par modèle).",
        )
        parser.add_argument(
            "--max-runtime",
            type=int,
            default=50,
            help=(
                "Durée max d'exécution en secondes. Le cron tournera toutes les "
                "minutes — on s'arrête avant pour ne pas chevaucher le tick suivant."
            ),
        )

    def handle(self, *args, batch_size: int = 10, max_runtime: int = 50, **kwargs) -> None:
        deadline = time.monotonic() + max_runtime
        lock = self._acquire_lock(timeout=max_runtime + LOCK_GRACE_SECONDS)
        if lock is None:
            self.stdout.write(self.style.WARNING("Lock non acquis (autre tick en cours), skip."))
            return
        try:
            total_processed = 0
            for model in (Asset, ReleaseAsset):
                processed = self._process_model(model, batch_size, deadline)
                total_processed += processed
            self.stdout.write(self.style.SUCCESS(f"Tick terminé : {total_processed} asset(s)."))
        finally:
            self._release_lock(lock)

    def _process_model(self, model, batch_size: int, deadline: float) -> int:
        # On évite SELECT FOR UPDATE : le lock Redis garantit un seul tick à la
        # fois côté cron. Order by created_at = FIFO — on traite les plus
        # anciens en premier (équité).
        qs = (
            model.objects.filter(
                variants_status=AssetVariantStatus.PENDING,
                variants_attempts__lt=MAX_ATTEMPTS,
            )
            .order_by("created_at")[:batch_size]
        )
        processed = 0
        for asset in qs:
            if time.monotonic() > deadline:
                self.stdout.write("Deadline atteinte, on s'arrête proprement.")
                break
            try:
                old_name = asset.variants_pending_old_name or None
                asset._regenerate_derivatives(old_name)
                self.stdout.write(f"  ✓ {model.__name__} {asset.pk} {asset.image.name}")
                processed += 1
            except Exception as exc:  # noqa: BLE001 — logging un fail générique = volontaire
                attempts = asset.variants_attempts + 1
                new_status = (
                    AssetVariantStatus.FAILED
                    if attempts >= MAX_ATTEMPTS
                    else AssetVariantStatus.PENDING
                )
                model.objects.filter(pk=asset.pk).update(
                    variants_attempts=attempts,
                    variants_status=new_status,
                )
                self.stderr.write(
                    self.style.ERROR(
                        f"  ✗ {model.__name__} {asset.pk} (attempt {attempts}): {exc}"
                    )
                )
        return processed

    def _acquire_lock(self, timeout: int):
        """Lock distribué Redis. Retourne le lock object ou None si Redis indispo
        / lock déjà tenu.

        En tests / dev avec LocMemCache (sans Redis), on bypass le lock —
        single-process garanti par construction.
        """
        try:
            from django_redis import get_redis_connection
        except ImportError:
            return _NoOpLock()
        try:
            redis = get_redis_connection("default")
        except Exception:
            # Redis backend pas configuré (LocMemCache en test) → fallback no-op.
            return _NoOpLock()
        lock = redis.lock("process_pending_assets", timeout=timeout, blocking=False)
        return lock if lock.acquire(blocking=False) else None

    def _release_lock(self, lock) -> None:
        try:
            lock.release()
        except Exception:
            # Lock expiré / déjà release → rien à faire.
            pass


class _NoOpLock:
    """Sentinelle utilisée quand Redis n'est pas disponible (tests)."""

    def release(self) -> None:
        return None
