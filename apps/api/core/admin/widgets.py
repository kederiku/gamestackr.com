"""Helpers réutilisables pour les ModelAdmin (image thumbnails, liens externes).

Conçus pour être appelés via `@unfold.decorators.display` dans les list_display.
"""

from django.utils.html import format_html
from django.utils.safestring import SafeString


def image_thumb(file_field, size: int = 48) -> SafeString | str:
    """Rendu HTML safe d'une mini-thumbnail à partir d'un FileField/ImageField.

    Retourne `"—"` si le champ est vide (les opérations admin sur null safe).
    `loading="lazy"` car les changelists peuvent afficher 50+ lignes."""
    if not file_field:
        return "—"
    return format_html(
        '<img src="{}" style="height:{}px;border-radius:4px;object-fit:cover;'
        'background:#222" loading="lazy">',
        file_field.url,
        size,
    )


def external_link(url: str, label: str = "Ouvrir") -> SafeString | str:
    """Lien externe avec icône ↗ (target=_blank, rel=noopener pour la sécurité)."""
    if not url:
        return "—"
    return format_html(
        '<a href="{}" target="_blank" rel="noopener noreferrer">{} ↗</a>', url, label
    )


def youtube_video_link(youtube_id: str) -> SafeString | str:
    if not youtube_id:
        return "—"
    return external_link(f"https://www.youtube.com/watch?v={youtube_id}", youtube_id)


def thumbnail_from_url(url: str, size: int = 48) -> SafeString | str:
    """Pour les URLs externes (ex: Video.thumbnail_url renvoie une URL YouTube)."""
    if not url:
        return "—"
    return format_html(
        '<img src="{}" style="height:{}px;border-radius:4px;object-fit:cover" loading="lazy">',
        url,
        size,
    )
