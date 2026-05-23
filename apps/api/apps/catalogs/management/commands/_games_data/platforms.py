"""Plateformes de jeu avec leur fabricant (FK Company)."""

# ---------------------------------------------------------------------------
# Platforms (avec leur fabricant). Pré-remplies par seed_catalog.
#
# `release_year` : année de la première sortie commerciale mondiale, source
# Wikipedia. Sert au tri intra-constructeur dans le filtre browse (PS5 au-
# dessus de PS4, etc.). `None` pour les plateformes "perpétuelles" (PC,
# Linux, mobile OS) qui n'ont pas une date de lancement single-shot
# significative pour un usage gaming.
#
# `manufacturer` : None pour PC car la plateforme PC est agnostique du
# constructeur (même si Windows est Microsoft, on parle ici de la plateforme
# de jeu PC dans son ensemble — DirectX, Steam, etc.). Microsoft conserve sa
# présence dans le filtre via les Xbox.
# ---------------------------------------------------------------------------
PLATFORMS_DATA: list[dict] = [
    {
        "slug": "pc",
        "name": "PC (Windows)",
        "abbreviation": "PC",
        "manufacturer": None,
        "release_year": None,
    },
    {
        "slug": "mac",
        "name": "macOS",
        "abbreviation": "Mac",
        "manufacturer": None,
        "release_year": 2001,
    },
    {
        "slug": "linux",
        "name": "Linux",
        "abbreviation": "Linux",
        "manufacturer": None,
        "release_year": 1991,
    },
    {
        "slug": "ios",
        "name": "iOS",
        "abbreviation": "iOS",
        "manufacturer": None,
        "release_year": 2007,
    },
    {
        "slug": "android",
        "name": "Android",
        "abbreviation": "Android",
        "manufacturer": None,
        "release_year": 2008,
    },
    {
        "slug": "ps5",
        "name": "PlayStation 5",
        "abbreviation": "PS5",
        "manufacturer": "sony-interactive-entertainment",
        "release_year": 2020,
    },
    {
        "slug": "ps4",
        "name": "PlayStation 4",
        "abbreviation": "PS4",
        "manufacturer": "sony-interactive-entertainment",
        "release_year": 2013,
    },
    {
        "slug": "ps3",
        "name": "PlayStation 3",
        "abbreviation": "PS3",
        "manufacturer": "sony-interactive-entertainment",
        "release_year": 2006,
    },
    {
        "slug": "ps2",
        "name": "PlayStation 2",
        "abbreviation": "PS2",
        "manufacturer": "sony-interactive-entertainment",
        "release_year": 2000,
    },
    {
        "slug": "ps1",
        "name": "PlayStation",
        "abbreviation": "PS1",
        "manufacturer": "sony-interactive-entertainment",
        "release_year": 1994,
    },
    {
        "slug": "psp",
        "name": "PlayStation Portable",
        "abbreviation": "PSP",
        "manufacturer": "sony-interactive-entertainment",
        "release_year": 2004,
    },
    {
        "slug": "ps-vita",
        "name": "PlayStation Vita",
        "abbreviation": "Vita",
        "manufacturer": "sony-interactive-entertainment",
        "release_year": 2011,
    },
    {
        "slug": "xbox-series",
        "name": "Xbox Series X|S",
        "abbreviation": "XSX",
        "manufacturer": "microsoft",
        "release_year": 2020,
    },
    {
        "slug": "xbox-one",
        "name": "Xbox One",
        "abbreviation": "XB1",
        "manufacturer": "microsoft",
        "release_year": 2013,
    },
    {
        "slug": "xbox-360",
        "name": "Xbox 360",
        "abbreviation": "X360",
        "manufacturer": "microsoft",
        "release_year": 2005,
    },
    {
        "slug": "xbox",
        "name": "Xbox",
        "abbreviation": "XBOX",
        "manufacturer": "microsoft",
        "release_year": 2001,
    },
    {
        "slug": "switch",
        "name": "Nintendo Switch",
        "abbreviation": "Switch",
        "manufacturer": "nintendo",
        "release_year": 2017,
    },
    {
        "slug": "wii-u",
        "name": "Wii U",
        "abbreviation": "Wii U",
        "manufacturer": "nintendo",
        "release_year": 2012,
    },
    {
        "slug": "wii",
        "name": "Wii",
        "abbreviation": "Wii",
        "manufacturer": "nintendo",
        "release_year": 2006,
    },
    {
        "slug": "gamecube",
        "name": "GameCube",
        "abbreviation": "GC",
        "manufacturer": "nintendo",
        "release_year": 2001,
    },
    {
        "slug": "n64",
        "name": "Nintendo 64",
        "abbreviation": "N64",
        "manufacturer": "nintendo",
        "release_year": 1996,
    },
    {
        "slug": "snes",
        "name": "Super Nintendo",
        "abbreviation": "SNES",
        "manufacturer": "nintendo",
        "release_year": 1990,
    },
    {
        "slug": "nes",
        "name": "Nintendo Entertainment System",
        "abbreviation": "NES",
        "manufacturer": "nintendo",
        "release_year": 1983,
    },
    {
        "slug": "3ds",
        "name": "Nintendo 3DS",
        "abbreviation": "3DS",
        "manufacturer": "nintendo",
        "release_year": 2011,
    },
    {
        "slug": "ds",
        "name": "Nintendo DS",
        "abbreviation": "DS",
        "manufacturer": "nintendo",
        "release_year": 2004,
    },
    {
        "slug": "gba",
        "name": "Game Boy Advance",
        "abbreviation": "GBA",
        "manufacturer": "nintendo",
        "release_year": 2001,
    },
    {
        "slug": "gbc",
        "name": "Game Boy Color",
        "abbreviation": "GBC",
        "manufacturer": "nintendo",
        "release_year": 1998,
    },
    {
        "slug": "gameboy",
        "name": "Game Boy",
        "abbreviation": "GB",
        "manufacturer": "nintendo",
        "release_year": 1989,
    },
]
