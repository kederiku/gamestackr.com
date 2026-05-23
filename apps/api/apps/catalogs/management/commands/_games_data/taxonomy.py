"""Taxonomies transversales : genres et tags pour le catalogue."""

# ---------------------------------------------------------------------------
# Genres (inchangé : upsert idempotent par slug dans seed_catalog)
# ---------------------------------------------------------------------------
GENRE_NAMES: list[str] = [
    "Action",
    "Adventure",
    "RPG",
    "FPS",
    "Strategy",
    "Sports",
    "Racing",
    "Puzzle",
    "Simulation",
    "Indie",
    "Platformer",
    "Fighting",
    "MMO",
    "Open World",
    "Survival",
    "Roguelike",
    "Horror",
    "Metroidvania",
    "Battle Royale",
    "Souls-like",
    "Sandbox",
    "Stealth",
    "Tactical",
    "Hack and Slash",
    "Card Game",
    "Hero Shooter",
    "Action-Adventure",
    "Visual Novel",
]


# ---------------------------------------------------------------------------
# Tags : caractéristiques transversales aux genres (mode de jeu, ambiance,
# difficulté, etc.). Un jeu peut être à la fois RPG (genre) et "Histoire" +
# "Choix moraux" + "Cinématique" (tags). Auto-attachés aux jeux par
# `seed_catalog._derive_tags_for_game()` à partir des genres/franchise.
# ---------------------------------------------------------------------------
TAG_NAMES: list[str] = [
    # Modes de jeu
    "Solo",
    "Multijoueur",
    "Coop",
    "Compétitif",
    "Couch coop",
    # Style narratif / ambiance
    "Histoire",
    "Choix moraux",
    "Cinématique",
    "Ambiance",
    "Sombre",
    "Lore profond",
    # Type de gameplay (transversal aux genres)
    "Action",
    "Aventure",
    "Réflexion",
    "Exploration",
    "Sport",
    # Difficulté
    "Difficile",
    # Production / esthétique
    "Roguelite",
    "Pixel art",
    "Stylé",
    # Méta
    "Free to Play",
    "Crossplay",
    "Speedrun",
    "VR",
    "Mods",
    "Cult classic",
    "Esport",
    "Famille",
    # Époque
    "Récent",
    "Classique",
    # Distribution
    "Multiplateforme",
]
