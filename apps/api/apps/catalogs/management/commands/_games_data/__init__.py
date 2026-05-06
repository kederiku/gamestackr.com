"""Re-export des données du seed depuis les sous-modules.

Préserve l'API historique (`from ._games_data import GAMES, GENRE_NAMES, ...`)
après le split en sous-fichiers par catégorie."""

from .companies import COMPANIES_DATA
from .games import GAMES
from .platforms import PLATFORMS_DATA
from .ratings import AGE_RATINGS_DATA, CONTENT_DESCRIPTORS_DATA
from .taxonomy import GENRE_NAMES, TAG_NAMES

__all__ = [
    "AGE_RATINGS_DATA",
    "COMPANIES_DATA",
    "CONTENT_DESCRIPTORS_DATA",
    "GAMES",
    "GENRE_NAMES",
    "PLATFORMS_DATA",
    "TAG_NAMES",
]
