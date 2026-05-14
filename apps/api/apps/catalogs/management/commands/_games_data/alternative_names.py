"""Noms alternatifs réels pour le seed (cf. apps/catalogs/models.py:GameAlternativeName).

Indexé par `game_slug` (slugify du `name` côté GAMES). Chaque entrée est un
tuple `(slug, kind, name, language, comment)` aligné sur les champs du modèle.

Toutes les entrées sont des données vérifiables :
- ALIAS : acronymes officiels ou usages communautaires massivement utilisés
- ORIGINAL : titre dans la langue native du studio développeur
  - CD Projekt Red (Pologne) : titres polonais (Wiedźmin)
  - Capcom (Japon) : titres japonais (バイオハザード = Biohazard, le nom JP de RE)
  - Square Enix, Konami, Nintendo, Atlus, Bandai Namco, Game Freak : titres
    japonais
- ROMANIZATION : translittération latine (système Hepburn standard) des
  titres japonais — utile pour les non-lecteurs de kanji/kana
- LOCALIZED : traduction officielle dans une 3e langue (Nintendo France/DE
  pour Pokémon notamment, qui traduit systématiquement tous les titres)
- HISTORICAL : ancien nom officiel de la même app (cas rare — Counter-Strike 2
  est techniquement la suite directe de CS:GO sur Steam, App ID 730 préservé)

Sources : Steam store pages, Nintendo France/Allemagne, sites éditeurs officiels.

NB : les game_slugs ne référencent que des jeux PRÉSENTS dans GAMES (cf. games.py).
Les entrées orphelines (slug introuvable au moment du seed) sont silencieusement
skippées par seed_catalog.py — pas besoin de nettoyer si un jeu est retiré.
"""

ALTERNATIVE_NAMES_DATA: list[tuple[str, str, str, str, str]] = [
    # ========================================================================
    # ALIAS — acronymes officiels & usages communautaires
    # ========================================================================
    ("baldurs-gate-3", "ALIAS", "BG3", "", "Acronyme communautaire"),
    ("red-dead-redemption-2", "ALIAS", "RDR2", "", "Acronyme communautaire"),
    ("counter-strike-2", "ALIAS", "CS2", "", "Acronyme officiel Valve"),
    ("counter-strike-global-offensive", "ALIAS", "CS:GO", "", "Acronyme officiel Valve"),
    ("grand-theft-auto-v", "ALIAS", "GTA V", "", "Abréviation usuelle"),
    ("grand-theft-auto-v", "ALIAS", "GTA 5", "", "Variante numérique"),
    ("the-elder-scrolls-v-skyrim", "ALIAS", "Skyrim", "", "Forme courte communément utilisée"),
    ("the-witcher-3-wild-hunt", "ALIAS", "TW3", "", "Acronyme communautaire"),
    ("the-witcher-2-assassins-of-kings", "ALIAS", "TW2", "", "Acronyme communautaire"),
    ("final-fantasy-vii-remake", "ALIAS", "FF7R", "", "Acronyme officiel Square Enix"),
    ("final-fantasy-vi", "ALIAS", "FF6", "", "Acronyme communautaire"),
    ("final-fantasy-xvi", "ALIAS", "FF16", "", "Acronyme communautaire"),
    ("final-fantasy-xiv", "ALIAS", "FFXIV", "", "Acronyme officiel Square Enix"),
    ("final-fantasy-xv", "ALIAS", "FF15", "", "Acronyme communautaire"),
    ("metal-gear-solid-v-the-phantom-pain", "ALIAS", "MGSV", "", "Acronyme officiel Konami"),
    ("metal-gear-solid-v-the-phantom-pain", "ALIAS", "MGS5", "", "Variante numérique"),
    ("league-of-legends", "ALIAS", "LoL", "", "Acronyme officiel Riot Games"),
    ("call-of-duty-modern-warfare-iii", "ALIAS", "MW3", "", "Acronyme officiel (édition 2023)"),
    ("the-legend-of-zelda-breath-of-the-wild", "ALIAS", "BotW", "", "Acronyme communautaire"),
    ("the-legend-of-zelda-tears-of-the-kingdom", "ALIAS", "TotK", "", "Acronyme communautaire"),
    ("the-last-of-us-part-ii", "ALIAS", "TLOU2", "", "Acronyme communautaire"),
    ("horizon-forbidden-west", "ALIAS", "HFW", "", "Acronyme communautaire"),
    ("elden-ring", "ALIAS", "ER", "", "Acronyme communautaire"),
    ("dark-souls-iii", "ALIAS", "DS3", "", "Acronyme communautaire"),
    ("devil-may-cry-5", "ALIAS", "DMC5", "", "Acronyme officiel Capcom"),
    ("animal-crossing-new-horizons", "ALIAS", "ACNH", "", "Acronyme communautaire"),
    ("kerbal-space-program", "ALIAS", "KSP", "", "Acronyme communautaire"),
    ("monster-hunter-world", "ALIAS", "MHW", "", "Acronyme officiel Capcom"),
    ("persona-5-royal", "ALIAS", "P5R", "", "Acronyme communautaire"),
    ("street-fighter-6", "ALIAS", "SF6", "", "Acronyme officiel Capcom"),
    ("mortal-kombat-1", "ALIAS", "MK1", "", "Acronyme officiel"),
    ("resident-evil-4-remake", "ALIAS", "RE4", "", "Acronyme officiel Capcom"),
    ("resident-evil-2-remake", "ALIAS", "RE2", "", "Acronyme officiel Capcom"),
    ("fire-emblem-three-houses", "ALIAS", "FE3H", "", "Acronyme communautaire"),
    ("super-smash-bros-ultimate", "ALIAS", "Smash Ultimate", "", "Forme courte usuelle"),
    # ========================================================================
    # ORIGINAL — nom dans la langue native du studio développeur
    # ========================================================================
    # CD Projekt Red — studio polonais ; le nom EN « The Witcher » est une
    # traduction de l'original polonais « Wiedźmin » (lit. « sorceleur »).
    ("the-witcher", "ORIGINAL", "Wiedźmin", "pl", "Titre polonais original (CD Projekt Red)"),
    (
        "the-witcher-2-assassins-of-kings",
        "ORIGINAL",
        "Wiedźmin 2: Zabójcy królów",
        "pl",
        "Titre polonais original",
    ),
    (
        "the-witcher-3-wild-hunt",
        "ORIGINAL",
        "Wiedźmin 3: Dziki Gon",
        "pl",
        "Titre polonais original",
    ),
    # Capcom utilise le nom « Biohazard » au Japon depuis 1996 — la franchise
    # n'a été renommée « Resident Evil » qu'à l'international (conflit de marque
    # avec un groupe de hardcore punk américain nommé Biohazard).
    (
        "resident-evil-4-remake",
        "ORIGINAL",
        "バイオハザード RE:4",
        "ja",
        "Titre japonais original (la franchise s'appelle Biohazard au Japon)",
    ),
    (
        "resident-evil-2-remake",
        "ORIGINAL",
        "バイオハザード RE:2",
        "ja",
        "Titre japonais original (Biohazard au Japon)",
    ),
    (
        "resident-evil-village",
        "ORIGINAL",
        "バイオハザード ヴィレッジ",
        "ja",
        "Titre japonais original (Biohazard Village)",
    ),
    (
        "resident-evil-7-biohazard",
        "ORIGINAL",
        "バイオハザード7 レジデント イービル",
        "ja",
        "Titre japonais : RE7 inverse exceptionnellement les deux noms (Biohazard Resident Evil)",
    ),
    # Square Enix — Final Fantasy a toujours été un titre japonais à l'origine
    (
        "final-fantasy-vii-remake",
        "ORIGINAL",
        "ファイナルファンタジーVII リメイク",
        "ja",
        "Titre japonais original",
    ),
    ("final-fantasy-vi", "ORIGINAL", "ファイナルファンタジーVI", "ja", "Titre japonais original"),
    (
        "final-fantasy-xvi",
        "ORIGINAL",
        "ファイナルファンタジーXVI",
        "ja",
        "Titre japonais original (Square Enix conserve la numérotation latine)",
    ),
    (
        "final-fantasy-xiv",
        "ORIGINAL",
        "ファイナルファンタジーXIV",
        "ja",
        "Titre japonais original",
    ),
    # Konami — Metal Gear est un titre japonais d'origine
    (
        "metal-gear-solid-v-the-phantom-pain",
        "ORIGINAL",
        "メタルギアソリッドV ファントムペイン",
        "ja",
        "Titre japonais original",
    ),
    # Nintendo — Zelda et Mario sont des franchises japonaises
    (
        "the-legend-of-zelda-breath-of-the-wild",
        "ORIGINAL",
        "ゼルダの伝説 ブレス オブ ザ ワイルド",
        "ja",
        "Titre japonais original",
    ),
    (
        "the-legend-of-zelda-tears-of-the-kingdom",
        "ORIGINAL",
        "ゼルダの伝説 ティアーズ オブ ザ キングダム",
        "ja",
        "Titre japonais original",
    ),
    (
        "super-mario-odyssey",
        "ORIGINAL",
        "スーパーマリオ オデッセイ",
        "ja",
        "Titre japonais original",
    ),
    # Bandai Namco — Tekken signifie littéralement « poing de fer » (鉄拳)
    (
        "tekken-8",
        "ORIGINAL",
        "鉄拳8",
        "ja",
        "Titre japonais original (鉄拳 = « poing de fer »)",
    ),
    # PlatinumGames / Sega — Bayonetta
    ("bayonetta-3", "ORIGINAL", "ベヨネッタ3", "ja", "Titre japonais original"),
    # Capcom — Monster Hunter
    (
        "monster-hunter-world",
        "ORIGINAL",
        "モンスターハンター:ワールド",
        "ja",
        "Titre japonais original",
    ),
    # Atlus — Persona (sous-série de Megami Tensei)
    (
        "persona-5-royal",
        "ORIGINAL",
        "ペルソナ5 ザ・ロイヤル",
        "ja",
        "Titre japonais original",
    ),
    # Capcom — Street Fighter
    (
        "street-fighter-6",
        "ORIGINAL",
        "ストリートファイター6",
        "ja",
        "Titre japonais original",
    ),
    # Game Freak / Nintendo — Pokémon est nommé « Pocket Monsters » au Japon
    (
        "pokemon-scarlet",
        "ORIGINAL",
        "ポケットモンスター スカーレット",
        "ja",
        "Titre japonais original (« Pocket Monsters » est le nom complet au Japon)",
    ),
    (
        "pokemon-sword",
        "ORIGINAL",
        "ポケットモンスター ソード",
        "ja",
        "Titre japonais original",
    ),
    (
        "pokemon-legends-arceus",
        "ORIGINAL",
        "ポケットモンスター LEGENDS アルセウス",
        "ja",
        "Titre japonais original",
    ),
    # ========================================================================
    # ROMANIZATION — translittération Hepburn (standard) des titres japonais
    # ========================================================================
    (
        "the-legend-of-zelda-tears-of-the-kingdom",
        "ROMANIZATION",
        "Zeruda no Densetsu: Tiāzu obu za Kingudamu",
        "ja",
        "Romanisation Hepburn",
    ),
    (
        "the-legend-of-zelda-breath-of-the-wild",
        "ROMANIZATION",
        "Zeruda no Densetsu: Buresu obu za Wairudo",
        "ja",
        "Romanisation Hepburn",
    ),
    (
        "persona-5-royal",
        "ROMANIZATION",
        "Perusona 5 Za Roiyaru",
        "ja",
        "Romanisation Hepburn",
    ),
    (
        "monster-hunter-world",
        "ROMANIZATION",
        "Monsutā Hantā: Wārudo",
        "ja",
        "Romanisation Hepburn",
    ),
    (
        "pokemon-scarlet",
        "ROMANIZATION",
        "Poketto Monsutā Sukāretto",
        "ja",
        "Romanisation Hepburn",
    ),
    (
        "super-mario-odyssey",
        "ROMANIZATION",
        "Sūpā Mario Odessei",
        "ja",
        "Romanisation Hepburn",
    ),
    (
        "tekken-8",
        "ROMANIZATION",
        "Tekken 8",
        "ja",
        "Romanisation : 鉄拳 se lit « tekken »",
    ),
    (
        "bayonetta-3",
        "ROMANIZATION",
        "Beyonetta 3",
        "ja",
        "Romanisation Hepburn",
    ),
    # ========================================================================
    # LOCALIZED — traductions officielles dans une 3e langue
    # Pokémon est l'unique grosse franchise dont Nintendo traduit le titre dans
    # toutes les langues (ailleurs, l'industrie garde le titre EN à l'export).
    # ========================================================================
    ("pokemon-scarlet", "LOCALIZED", "Pokémon Écarlate", "fr", "Titre français officiel"),
    ("pokemon-scarlet", "LOCALIZED", "Pokémon Karmesin", "de", "Titre allemand officiel"),
    ("pokemon-sword", "LOCALIZED", "Pokémon Épée", "fr", "Titre français officiel"),
    ("pokemon-sword", "LOCALIZED", "Pokémon Schwert", "de", "Titre allemand officiel"),
    ("pokemon-sun", "LOCALIZED", "Pokémon Soleil", "fr", "Titre français officiel"),
    ("pokemon-sun", "LOCALIZED", "Pokémon Sonne", "de", "Titre allemand officiel"),
    ("pokemon-gold", "LOCALIZED", "Pokémon Or", "fr", "Titre français officiel"),
    ("pokemon-gold", "LOCALIZED", "Pokémon Goldene Edition", "de", "Titre allemand officiel"),
    ("pokemon-red", "LOCALIZED", "Pokémon Rouge", "fr", "Titre français officiel"),
    ("pokemon-red", "LOCALIZED", "Pokémon Rote Edition", "de", "Titre allemand officiel"),
    (
        "pokemon-legends-arceus",
        "LOCALIZED",
        "Pokémon Légendes : Arceus",
        "fr",
        "Titre français officiel",
    ),
    (
        "pokemon-legends-arceus",
        "LOCALIZED",
        "Pokémon Legenden: Arceus",
        "de",
        "Titre allemand officiel",
    ),
    # ========================================================================
    # HISTORICAL — ancien nom officiel de la même app
    # ========================================================================
    # Counter-Strike 2 a remplacé Counter-Strike: Global Offensive le 27 sept.
    # 2023. Steam App ID 730 conservé : pour les joueurs, la « même » app est
    # devenue CS2. Cas rare et bien documenté de rebrand sans changement
    # d'identifiant technique.
    (
        "counter-strike-2",
        "HISTORICAL",
        "Counter-Strike: Global Offensive",
        "",
        "Nom de l'app jusqu'au 27 septembre 2023 (même Steam App ID 730)",
    ),
]
