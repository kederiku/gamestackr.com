"""Re-export des données du seed depuis les sous-modules.

Préserve l'API historique (`from ._games_data import GAMES, GENRE_NAMES, ...`)
après le split en sous-fichiers par catégorie."""

from .alternative_names import ALTERNATIVE_NAMES_DATA
from .companies import COMPANIES_DATA
from .external_links import EXTERNAL_LINKS_OVERRIDES
from .games import GAMES
from .platforms import PLATFORMS_DATA
from .ratings import AGE_RATINGS_DATA, CONTENT_DESCRIPTORS_DATA
from .streaming import CREATORS_DATA, PLAYLIST_NAME_TEMPLATES, VIDEO_TITLE_TEMPLATES
from .studios import STUDIOS_FLAGSHIP_DATA
from .taxonomy import GENRE_NAMES, TAG_NAMES

__all__ = [
    "AGE_RATINGS_DATA",
    "ALTERNATIVE_NAMES_DATA",
    "COMPANIES_DATA",
    "CONTENT_DESCRIPTORS_DATA",
    "CREATORS_DATA",
    "EXTERNAL_LINKS_OVERRIDES",
    "GAMES",
    "GENRE_NAMES",
    "PLATFORMS_DATA",
    "PLAYLIST_NAME_TEMPLATES",
    "STUDIOS_FLAGSHIP_DATA",
    "TAG_NAMES",
    "VIDEO_TITLE_TEMPLATES",
]
