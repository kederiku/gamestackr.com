"""Relations utilisées pour afficher une carte de jeu sans requêtes par carte."""

GAME_LIST_PREFETCH: tuple[str, ...] = (
    "genres",
    "assets",
    "releases__platform",
    "age_ratings__age_rating__organization",
)


def game_list_prefetch(prefix: str = "") -> tuple[str, ...]:
    """Préfixe les relations quand le jeu est atteint via une clé étrangère."""
    if not prefix:
        return GAME_LIST_PREFETCH
    return tuple(f"{prefix}__{rel}" for rel in GAME_LIST_PREFETCH)
