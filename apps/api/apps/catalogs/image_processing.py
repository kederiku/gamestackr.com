"""Conversion vers formats modernes (WebP + AVIF), génération de variantes
responsive et blurhash pour les Assets.

Pipeline appelé synchroniquement depuis Asset.save() : pour chaque image
originale on produit jusqu'à N variantes redimensionnées dans chaque format
(pas d'upscale) et un blurhash court pour servir de placeholder côté client.

AVIF est ~30% plus léger que WebP à qualité visuelle équivalente, supporté
par Chrome 85+, Safari 16+, Firefox 93+, iOS 16+. Le navigateur sélectionne
automatiquement le meilleur format via `<picture><source type="image/avif">`.
"""

from io import BytesIO
from pathlib import Path

import blurhash

# pillow-avif-plugin enregistre le codec AVIF dans Pillow au moment de l'import.
# Sans cet import, `image.save(format="AVIF")` lèverait `KeyError: AVIF`.
import pillow_avif  # noqa: F401
from django.core.files.base import ContentFile
from django.core.files.storage import Storage
from PIL import Image

from .storage import OverwriteStorage

# Largeurs cibles en pixels. Hauteur recalculée pour préserver le ratio.
# 320 : carousel mobile / vignettes ; 640 : mobile retina + web small ; 1280 : hero web.
ASSET_VARIANT_WIDTHS = (320, 640, 1280)

# Formats produits, par ordre de préférence (le plus efficace en premier).
# Le navigateur web pioche dans cet ordre via <picture><source>.
ASSET_VARIANT_FORMATS = ("avif", "webp")

WEBP_QUALITY = 80
WEBP_METHOD = 6  # 0 = rapide / 6 = lent + meilleure compression. OK en sync admin.

# AVIF qualité 50 ≈ WebP 80 visuellement, ~30% plus léger.
# speed 6 = bon compromis (0 = très lent, 10 = rapide). Sync admin = OK.
AVIF_QUALITY = 50
AVIF_SPEED = 6

BLURHASH_X_COMPONENTS = 4
BLURHASH_Y_COMPONENTS = 3
BLURHASH_DOWNSCALE = 32  # blurhash est lent en O(width*height) → downscale d'abord


def variant_path(original_name: str, width: int, fmt: str = "webp") -> str:
    """`games/.../hero_0.png` + (320, "webp") → `games/.../hero_0_320w.webp`."""
    p = Path(original_name)
    return str(p.with_name(f"{p.stem}_{width}w.{fmt}"))


def _save_variant(image: Image.Image, fmt: str) -> bytes:
    buf = BytesIO()
    if fmt == "webp":
        image.save(buf, format="WEBP", quality=WEBP_QUALITY, method=WEBP_METHOD)
    elif fmt == "avif":
        image.save(buf, format="AVIF", quality=AVIF_QUALITY, speed=AVIF_SPEED)
    else:
        raise ValueError(f"Format non supporté : {fmt}")
    return buf.getvalue()


def generate_variants(
    pil_image: Image.Image,
    original_name: str,
    storage: Storage,
    widths: tuple[int, ...] = ASSET_VARIANT_WIDTHS,
    formats: tuple[str, ...] = ASSET_VARIANT_FORMATS,
) -> dict[str, dict[int, str]]:
    """Produit les variantes redimensionnées dans chaque format demandé.

    Skip silencieusement les largeurs supérieures à l'original (pas d'upscale —
    ça dégraderait la qualité sans gain visuel).

    Retourne `{format: {width: storage_path}}` pour les variantes effectivement
    générées (un format peut donc apparaître avec un dict vide si l'original
    est plus petit que toutes les largeurs cibles).
    """
    src = pil_image.convert("RGBA" if pil_image.mode in ("RGBA", "LA", "P") else "RGB")

    # Pré-calcule les redimensionnements une seule fois — réutilisés pour
    # chaque format. Économise N-1 resize() par variante.
    resized_by_width: dict[int, Image.Image] = {}
    for w in widths:
        if w >= src.width:
            continue
        ratio = w / src.width
        h = max(1, round(src.height * ratio))
        resized_by_width[w] = src.resize((w, h), Image.Resampling.LANCZOS)

    out: dict[str, dict[int, str]] = {fmt: {} for fmt in formats}
    for fmt in formats:
        for w, resized in resized_by_width.items():
            data = _save_variant(resized, fmt)
            path = variant_path(original_name, w, fmt)
            # OverwriteStorage écrase si le path existe (cohérent avec original déterministe).
            storage.save(path, ContentFile(data))
            out[fmt][w] = path
    return out


def compute_blurhash(pil_image: Image.Image) -> str:
    """Encode un blurhash court (~30 chars) à partir de l'image.

    Downscale agressif d'abord car l'algorithme est en O(width*height) et on
    n'a pas besoin de précision au-delà de quelques composantes de fréquence.

    Le package `blurhash` (halcy) attend une liste 2D de pixels [r, g, b] ;
    on convertit le PIL.Image en cette structure.
    """
    img = pil_image.convert("RGB")
    img.thumbnail((BLURHASH_DOWNSCALE, BLURHASH_DOWNSCALE), Image.Resampling.LANCZOS)
    width, _ = img.size
    flat = list(img.getdata())
    rows = [
        [list(px) for px in flat[y * width : (y + 1) * width]]
        for y in range(img.size[1])
    ]
    return blurhash.encode(rows, BLURHASH_X_COMPONENTS, BLURHASH_Y_COMPONENTS)


def delete_variants_for(original_name: str, storage: Storage = None) -> None:
    """Supprime les fichiers de variantes (tous formats) liés à un original donné.

    Utilisé quand le path de l'original change (rename type/order) pour ne pas
    laisser d'orphelins, ou quand on veut régénérer from scratch.
    """
    if storage is None:
        storage = OverwriteStorage()
    for fmt in ASSET_VARIANT_FORMATS:
        for w in ASSET_VARIANT_WIDTHS:
            path = variant_path(original_name, w, fmt)
            if storage.exists(path):
                storage.delete(path)
