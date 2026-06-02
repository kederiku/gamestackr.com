from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from .cache import invalidate_legal_cache
from .models import LegalDocument, LegalSection, LegalVariable


@receiver(post_save, sender=LegalDocument)
@receiver(post_delete, sender=LegalDocument)
@receiver(post_save, sender=LegalSection)
@receiver(post_delete, sender=LegalSection)
@receiver(post_save, sender=LegalVariable)
@receiver(post_delete, sender=LegalVariable)
def _invalidate_legal_cache(sender, **kwargs) -> None:
    """Toute édition d'un document, d'une section ou d'une variable purge le
    cache légal → les changements admin sont visibles immédiatement."""
    invalidate_legal_cache()
