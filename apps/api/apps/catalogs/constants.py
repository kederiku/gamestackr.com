"""Constantes catalogs centralisées.

Regroupe les valeurs « magic » auparavant disséminées dans `models.py` et
`image_processing.py` (sharding des assets, pipeline de variantes responsive,
paramètres blurhash). Les modules d'origine ré-importent ces noms pour ne pas
casser leurs consommateurs (`from catalogs.models import ASSET_BUCKET_WIDTH`,
`from catalogs.image_processing import ASSET_VARIANT_FORMATS`, …).
"""

from __future__ import annotations

# --- Sharding des assets par ID -------------------------------------------------

# Largeur du bucket pour le sharding par ID. 1000 = 1 dossier bucket par tranche
# de 1000 jeux. Avec 1M jeux : 1000 buckets x 1000 jeux = lisible et scalable.
ASSET_BUCKET_WIDTH = 1000

# --- Pipeline de variantes responsive (WebP + AVIF) -----------------------------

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

# --- Blurhash (placeholder basse résolution) ------------------------------------

BLURHASH_X_COMPONENTS = 4
BLURHASH_Y_COMPONENTS = 3
BLURHASH_DOWNSCALE = 32  # blurhash est lent en O(width*height) → downscale d'abord
