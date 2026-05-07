"""Validateurs custom pour les fichiers d'image du catalog."""

from __future__ import annotations

from pathlib import Path

from django.core.exceptions import ValidationError
from django.utils.translation import gettext_lazy as _
from PIL import Image, UnidentifiedImageError

SVG_EXTENSIONS = {".svg"}


def validate_image_or_svg(value) -> None:
    """Validateur compatible ImageField mais qui accepte aussi les SVG.

    Pillow ne supporte pas le SVG (format vectoriel XML, pas raster). Pour les
    icônes / logos d'age rating et content descriptors, on veut autoriser le
    SVG (qualité parfaite quel que soit le ratio d'affichage).

    Logique :
    1. Si l'extension est `.svg` → validation laxiste : extension + sniff de
       contenu (présence d'un tag `<svg>` dans les premiers Ko). On évite de
       parser le XML (XXE risk + dépendance defusedxml inutile pour ce
       cas non-éditeur).
    2. Sinon → on tente Pillow `Image.open + verify()` comme un ImageField
       standard.
    3. Sinon → ValidationError.
    """
    if not value:
        return

    name = (getattr(value, "name", "") or "").lower()
    suffix = Path(name).suffix

    if suffix in SVG_EXTENSIONS:
        try:
            value.seek(0)
            head = value.read(1024)
            value.seek(0)
        except (OSError, ValueError) as exc:
            raise ValidationError(_("Fichier SVG illisible.")) from exc
        if isinstance(head, bytes):
            head_text = head.decode("utf-8", errors="ignore")
        else:
            head_text = head
        if "<svg" not in head_text.lower():
            raise ValidationError(_("Le fichier SVG ne contient pas de tag <svg>."))
        return

    # Image raster : on délègue à Pillow.
    try:
        value.seek(0)
        with Image.open(value) as img:
            img.verify()
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ValidationError(
            _("Le fichier doit être une image (PNG, JPEG, WebP) ou un SVG.")
        ) from exc
    finally:
        try:
            value.seek(0)
        except (OSError, ValueError):
            pass
