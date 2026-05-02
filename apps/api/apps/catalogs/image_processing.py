"""Conversion WebP, génération de variantes responsive et blurhash pour les Assets.

Pipeline appelé synchroniquement depuis Asset.save() : pour chaque image originale
on produit jusqu'à N variantes WebP redimensionnées (pas d'upscale) et un blurhash
court pour servir de placeholder côté client.
"""

from pathlib import Path

import blurhash
from django.core.files.base import ContentFile
from django.core.files.storage import Storage
from PIL import Image

from .storage import OverwriteStorage

# Largeurs cibles en pixels. Hauteur recalculée pour préserver le ratio.
# 320 : carousel mobile / vignettes ; 640 : mobile retina + web small ; 1280 : hero web.
ASSET_VARIANT_WIDTHS = (320, 640, 1280)
WEBP_QUALITY = 80
WEBP_METHOD = 6  # 0 = rapide / 6 = lent + meilleure compression. OK en sync admin.

BLURHASH_X_COMPONENTS = 4
BLURHASH_Y_COMPONENTS = 3
BLURHASH_DOWNSCALE = 32  # blurhash est lent en O(width*height) → downscale d'abord


def variant_path(original_name: str, width: int) -> str:
    """`games/.../hero_0.png` + 320 → `games/.../hero_0_320w.webp`."""
    p = Path(original_name)
    return str(p.with_name(f"{p.stem}_{width}w.webp"))


def generate_variants(
    pil_image: Image.Image,
    original_name: str,
    storage: Storage,
    widths: tuple[int, ...] = ASSET_VARIANT_WIDTHS,
) -> dict[int, str]:
    """Produit les variantes WebP redimensionnées et les écrit via `storage`.

    Skip silencieusement les largeurs supérieures à l'original (pas d'upscale —
    ça dégraderait la qualité sans gain visuel).

    Retourne `{width: storage_path}` pour les variantes effectivement générées.
    """
    src = pil_image.convert("RGBA" if pil_image.mode in ("RGBA", "LA", "P") else "RGB")

    out: dict[int, str] = {}
    for w in widths:
        if w >= src.width:
            continue
        ratio = w / src.width
        h = max(1, round(src.height * ratio))
        resized = src.resize((w, h), Image.Resampling.LANCZOS)

        from io import BytesIO

        buf = BytesIO()
        resized.save(buf, format="WEBP", quality=WEBP_QUALITY, method=WEBP_METHOD)
        path = variant_path(original_name, w)
        # OverwriteStorage écrase si le path existe (cohérent avec original déterministe).
        storage.save(path, ContentFile(buf.getvalue()))
        out[w] = path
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
    """Supprime les fichiers de variantes liés à un original donné.

    Utilisé quand le path de l'original change (rename type/order) pour ne pas
    laisser d'orphelins, ou quand on veut régénérer from scratch.
    """
    if storage is None:
        storage = OverwriteStorage()
    for w in ASSET_VARIANT_WIDTHS:
        path = variant_path(original_name, w)
        if storage.exists(path):
            storage.delete(path)
