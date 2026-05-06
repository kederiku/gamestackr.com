"""Plateformes de jeu avec leur fabricant (FK Company)."""

# ---------------------------------------------------------------------------
# Platforms (avec leur fabricant). Pré-remplies par seed_catalog.
# ---------------------------------------------------------------------------
PLATFORMS_DATA: list[dict] = [
    {"slug": "pc", "name": "PC (Windows)", "abbreviation": "PC", "manufacturer": "microsoft"},
    {"slug": "mac", "name": "macOS", "abbreviation": "Mac", "manufacturer": None},
    {"slug": "linux", "name": "Linux", "abbreviation": "Linux", "manufacturer": None},
    {"slug": "ios", "name": "iOS", "abbreviation": "iOS", "manufacturer": None},
    {"slug": "android", "name": "Android", "abbreviation": "Android", "manufacturer": None},
    {
        "slug": "ps5",
        "name": "PlayStation 5",
        "abbreviation": "PS5",
        "manufacturer": "sony-interactive-entertainment",
    },
    {
        "slug": "ps4",
        "name": "PlayStation 4",
        "abbreviation": "PS4",
        "manufacturer": "sony-interactive-entertainment",
    },
    {
        "slug": "ps3",
        "name": "PlayStation 3",
        "abbreviation": "PS3",
        "manufacturer": "sony-interactive-entertainment",
    },
    {
        "slug": "ps2",
        "name": "PlayStation 2",
        "abbreviation": "PS2",
        "manufacturer": "sony-interactive-entertainment",
    },
    {
        "slug": "ps1",
        "name": "PlayStation",
        "abbreviation": "PS1",
        "manufacturer": "sony-interactive-entertainment",
    },
    {
        "slug": "psp",
        "name": "PlayStation Portable",
        "abbreviation": "PSP",
        "manufacturer": "sony-interactive-entertainment",
    },
    {
        "slug": "ps-vita",
        "name": "PlayStation Vita",
        "abbreviation": "Vita",
        "manufacturer": "sony-interactive-entertainment",
    },
    {
        "slug": "xbox-series",
        "name": "Xbox Series X|S",
        "abbreviation": "XSX",
        "manufacturer": "microsoft",
    },
    {"slug": "xbox-one", "name": "Xbox One", "abbreviation": "XB1", "manufacturer": "microsoft"},
    {"slug": "xbox-360", "name": "Xbox 360", "abbreviation": "X360", "manufacturer": "microsoft"},
    {"slug": "xbox", "name": "Xbox", "abbreviation": "XBOX", "manufacturer": "microsoft"},
    {
        "slug": "switch",
        "name": "Nintendo Switch",
        "abbreviation": "Switch",
        "manufacturer": "nintendo",
    },
    {"slug": "wii-u", "name": "Wii U", "abbreviation": "Wii U", "manufacturer": "nintendo"},
    {"slug": "wii", "name": "Wii", "abbreviation": "Wii", "manufacturer": "nintendo"},
    {"slug": "gamecube", "name": "GameCube", "abbreviation": "GC", "manufacturer": "nintendo"},
    {"slug": "n64", "name": "Nintendo 64", "abbreviation": "N64", "manufacturer": "nintendo"},
    {"slug": "snes", "name": "Super Nintendo", "abbreviation": "SNES", "manufacturer": "nintendo"},
    {
        "slug": "nes",
        "name": "Nintendo Entertainment System",
        "abbreviation": "NES",
        "manufacturer": "nintendo",
    },
    {"slug": "3ds", "name": "Nintendo 3DS", "abbreviation": "3DS", "manufacturer": "nintendo"},
    {"slug": "ds", "name": "Nintendo DS", "abbreviation": "DS", "manufacturer": "nintendo"},
    {"slug": "gba", "name": "Game Boy Advance", "abbreviation": "GBA", "manufacturer": "nintendo"},
    {"slug": "gbc", "name": "Game Boy Color", "abbreviation": "GBC", "manufacturer": "nintendo"},
    {"slug": "gameboy", "name": "Game Boy", "abbreviation": "GB", "manufacturer": "nintendo"},
]
