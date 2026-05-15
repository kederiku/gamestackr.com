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
    # ========================================================================
    # EXTENSION : couverture massive du catalog (acronymes communautaires
    # & titres japonais des éditeurs JP). Toutes les entrées sont vérifiables.
    # ========================================================================
    # ---------- ALIAS supplémentaires ----------
    ("cyberpunk-2077", "ALIAS", "CP77", "", "Acronyme communautaire"),
    ("cyberpunk-2077", "ALIAS", "Cyberpunk", "", "Forme courte usuelle"),
    ("fallout-4", "ALIAS", "FO4", "", "Acronyme communautaire"),
    ("mass-effect-2", "ALIAS", "ME2", "", "Acronyme communautaire"),
    ("mass-effect", "ALIAS", "ME1", "", "Acronyme rétroactif (post ME2)"),
    ("mass-effect-3", "ALIAS", "ME3", "", "Acronyme communautaire"),
    ("mass-effect-legendary-edition", "ALIAS", "MELE", "", "Acronyme communautaire"),
    ("dragon-age-origins", "ALIAS", "DAO", "", "Acronyme communautaire"),
    ("dragon-age-ii", "ALIAS", "DA2", "", "Acronyme communautaire"),
    ("dragon-age-inquisition", "ALIAS", "DAI", "", "Acronyme communautaire"),
    ("divinity-original-sin-2", "ALIAS", "DOS2", "", "Acronyme communautaire"),
    ("diablo-iii", "ALIAS", "D3", "", "Acronyme officiel Blizzard"),
    ("diablo-iv", "ALIAS", "D4", "", "Acronyme officiel Blizzard"),
    ("path-of-exile", "ALIAS", "PoE", "", "Acronyme officiel Grinding Gear Games"),
    ("genshin-impact", "ALIAS", "Genshin", "", "Forme courte communément utilisée"),
    ("apex-legends", "ALIAS", "Apex", "", "Forme courte usuelle"),
    ("overwatch-2", "ALIAS", "OW2", "", "Acronyme officiel Blizzard"),
    ("god-of-war", "ALIAS", "GoW", "", "Acronyme communautaire (reboot 2018)"),
    ("god-of-war-ragnarok", "ALIAS", "GoWR", "", "Acronyme communautaire"),
    ("god-of-war-iii", "ALIAS", "GoW3", "", "Acronyme communautaire"),
    ("uncharted-4-a-thiefs-end", "ALIAS", "U4", "", "Acronyme communautaire"),
    (
        "marvels-spider-man",
        "ALIAS",
        "Spider-Man PS4",
        "",
        "Désignation communautaire (reboot Insomniac)",
    ),
    ("marvels-spider-man-2", "ALIAS", "Spider-Man 2", "", "Forme courte officielle"),
    ("horizon-zero-dawn", "ALIAS", "HZD", "", "Acronyme communautaire"),
    ("sekiro-shadows-die-twice", "ALIAS", "Sekiro", "", "Forme courte usuelle"),
    ("bloodborne", "ALIAS", "BB", "", "Acronyme communautaire"),
    ("hollow-knight", "ALIAS", "HK", "", "Acronyme communautaire"),
    ("super-mario-bros-wonder", "ALIAS", "SMBW", "", "Acronyme communautaire"),
    ("super-mario-galaxy", "ALIAS", "SMG", "", "Acronyme communautaire"),
    ("super-mario-galaxy-2", "ALIAS", "SMG2", "", "Acronyme communautaire"),
    ("super-mario-64", "ALIAS", "SM64", "", "Acronyme communautaire"),
    ("the-legend-of-zelda-ocarina-of-time", "ALIAS", "OoT", "", "Acronyme communautaire"),
    ("the-legend-of-zelda-majoras-mask", "ALIAS", "MM", "", "Acronyme communautaire"),
    ("the-legend-of-zelda-the-wind-waker", "ALIAS", "WW", "", "Acronyme communautaire"),
    ("the-legend-of-zelda-the-wind-waker", "ALIAS", "TWW", "", "Acronyme alternatif"),
    ("the-legend-of-zelda-twilight-princess", "ALIAS", "TP", "", "Acronyme communautaire"),
    ("the-legend-of-zelda-a-link-to-the-past", "ALIAS", "ALttP", "", "Acronyme communautaire"),
    ("the-witcher", "ALIAS", "TW1", "", "Acronyme rétroactif (post TW2/TW3)"),
    ("persona-3-reload", "ALIAS", "P3R", "", "Acronyme officiel Atlus"),
    ("persona-4-golden", "ALIAS", "P4G", "", "Acronyme officiel Atlus"),
    ("half-life", "ALIAS", "HL1", "", "Acronyme rétroactif"),
    ("half-life-2", "ALIAS", "HL2", "", "Acronyme communautaire"),
    ("half-life-alyx", "ALIAS", "Alyx", "", "Forme courte usuelle"),
    ("forza-horizon-5", "ALIAS", "FH5", "", "Acronyme officiel Playground Games"),
    ("forza-horizon-4", "ALIAS", "FH4", "", "Acronyme officiel Playground Games"),
    ("gran-turismo-7", "ALIAS", "GT7", "", "Acronyme officiel Polyphony Digital"),
    ("gran-turismo-sport", "ALIAS", "GT Sport", "", "Forme courte officielle"),
    ("mario-kart-8-deluxe", "ALIAS", "MK8DX", "", "Acronyme communautaire"),
    ("mario-kart-8-deluxe", "ALIAS", "MK8 Deluxe", "", "Variante usuelle"),
    ("rocket-league", "ALIAS", "RL", "", "Acronyme communautaire"),
    ("mortal-kombat-11", "ALIAS", "MK11", "", "Acronyme officiel NetherRealm"),
    ("street-fighter-v", "ALIAS", "SFV", "", "Acronyme officiel Capcom"),
    ("tekken-7", "ALIAS", "T7", "", "Acronyme communautaire"),
    ("starcraft-ii", "ALIAS", "SC2", "", "Acronyme officiel Blizzard"),
    ("civilization-vi", "ALIAS", "Civ6", "", "Acronyme communautaire"),
    ("civilization-v", "ALIAS", "Civ5", "", "Acronyme communautaire"),
    ("age-of-empires-iv", "ALIAS", "AoE4", "", "Acronyme officiel"),
    ("crusader-kings-iii", "ALIAS", "CK3", "", "Acronyme officiel Paradox"),
    ("total-war-warhammer-iii", "ALIAS", "TWW3", "", "Acronyme officiel Creative Assembly"),
    ("total-war-three-kingdoms", "ALIAS", "3K", "", "Forme courte communautaire"),
    ("xcom-2", "ALIAS", "XCOM2", "", "Variante orthographique"),
    ("xcom-enemy-unknown", "ALIAS", "XCOM EU", "", "Acronyme communautaire"),
    ("ea-sports-fc-24", "ALIAS", "FC 24", "", "Forme courte officielle EA"),
    ("the-elder-scrolls-iii-morrowind", "ALIAS", "Morrowind", "", "Forme courte usuelle"),
    ("the-elder-scrolls-iv-oblivion", "ALIAS", "Oblivion", "", "Forme courte usuelle"),
    ("the-elder-scrolls-online", "ALIAS", "ESO", "", "Acronyme officiel Bethesda"),
    ("call-of-duty-modern-warfare-2-2009", "ALIAS", "MW2", "", "Acronyme officiel (édition 2009)"),
    ("call-of-duty-black-ops", "ALIAS", "BO", "", "Acronyme communautaire (édition 2010)"),
    ("call-of-duty-black-ops-ii", "ALIAS", "BO2", "", "Acronyme communautaire"),
    ("call-of-duty-black-ops-cold-war", "ALIAS", "Cold War", "", "Forme courte communautaire"),
    ("call-of-duty-wwii", "ALIAS", "CoD WWII", "", "Préfixe usuel"),
    ("resident-evil-3-remake", "ALIAS", "RE3", "", "Acronyme officiel Capcom"),
    ("resident-evil-zero", "ALIAS", "RE0", "", "Acronyme officiel Capcom"),
    ("resident-evil-7-biohazard", "ALIAS", "RE7", "", "Acronyme officiel Capcom"),
    ("resident-evil-village", "ALIAS", "RE Village", "", "Forme courte"),
    ("resident-evil-village", "ALIAS", "RE8", "", "Acronyme communautaire (8e jeu numéroté)"),
    ("final-fantasy-ix", "ALIAS", "FF9", "", "Acronyme communautaire"),
    ("final-fantasy-x", "ALIAS", "FF10", "", "Acronyme communautaire"),
    ("final-fantasy-xii", "ALIAS", "FF12", "", "Acronyme communautaire"),
    ("metal-gear-solid-3-snake-eater", "ALIAS", "MGS3", "", "Acronyme officiel Konami"),
    ("the-last-of-us-part-ii", "ALIAS", "TLoU2", "", "Acronyme communautaire"),
    ("crash-bandicoot-n-sane-trilogy", "ALIAS", "Crash Trilogy", "", "Forme courte usuelle"),
    (
        "uncharted-the-nathan-drake-collection",
        "ALIAS",
        "Uncharted Trilogy",
        "",
        "Forme courte usuelle",
    ),
    ("uncharted-the-lost-legacy", "ALIAS", "Lost Legacy", "", "Forme courte usuelle"),
    ("grand-theft-auto-iv", "ALIAS", "GTA IV", "", "Forme officielle"),
    ("grand-theft-auto-iv", "ALIAS", "GTA 4", "", "Variante numérique"),
    ("grand-theft-auto-san-andreas", "ALIAS", "GTA SA", "", "Acronyme communautaire"),
    ("grand-theft-auto-san-andreas", "ALIAS", "San Andreas", "", "Forme courte usuelle"),
    ("dark-souls-remastered", "ALIAS", "DS1 Remastered", "", "Forme communautaire"),
    ("devil-may-cry-4", "ALIAS", "DMC4", "", "Acronyme officiel Capcom"),
    ("super-smash-bros-ultimate", "ALIAS", "Ultimate", "", "Forme ultra-courte communautaire"),
    ("subnautica", "ALIAS", "SN", "", "Acronyme rare mais utilisé"),
    ("phasmophobia", "ALIAS", "Phasmo", "", "Diminutif communautaire"),
    ("animal-crossing-new-leaf", "ALIAS", "ACNL", "", "Acronyme communautaire"),
    # ---------- ORIGINAL : titres japonais (éditeurs JP) ----------
    # Capcom — RE/Biohazard
    (
        "resident-evil-3-remake",
        "ORIGINAL",
        "バイオハザード RE:3",
        "ja",
        "Titre japonais original (Biohazard au Japon)",
    ),
    (
        "resident-evil-zero",
        "ORIGINAL",
        "バイオハザード0",
        "ja",
        "Titre japonais original",
    ),
    # Capcom — Devil May Cry
    (
        "devil-may-cry-4",
        "ORIGINAL",
        "デビル メイ クライ 4",
        "ja",
        "Titre japonais original",
    ),
    # Capcom — Street Fighter
    (
        "street-fighter-v",
        "ORIGINAL",
        "ストリートファイターV",
        "ja",
        "Titre japonais original",
    ),
    # Square Enix — FF
    (
        "final-fantasy-ix",
        "ORIGINAL",
        "ファイナルファンタジーIX",
        "ja",
        "Titre japonais original",
    ),
    (
        "final-fantasy-x",
        "ORIGINAL",
        "ファイナルファンタジーX",
        "ja",
        "Titre japonais original",
    ),
    (
        "final-fantasy-xii",
        "ORIGINAL",
        "ファイナルファンタジーXII",
        "ja",
        "Titre japonais original",
    ),
    (
        "final-fantasy-xv",
        "ORIGINAL",
        "ファイナルファンタジーXV",
        "ja",
        "Titre japonais original",
    ),
    # Konami — Metal Gear
    (
        "metal-gear-solid-3-snake-eater",
        "ORIGINAL",
        "メタルギアソリッド3 スネークイーター",
        "ja",
        "Titre japonais original",
    ),
    # Konami — Silent Hill
    (
        "silent-hill-2-remake",
        "ORIGINAL",
        "サイレントヒル2",
        "ja",
        "Titre japonais original (Konami)",
    ),
    # Nintendo — Zelda
    (
        "the-legend-of-zelda-ocarina-of-time",
        "ORIGINAL",
        "ゼルダの伝説 時のオカリナ",
        "ja",
        "Titre japonais original (« Toki no Okarina »)",
    ),
    (
        "the-legend-of-zelda-majoras-mask",
        "ORIGINAL",
        "ゼルダの伝説 ムジュラの仮面",
        "ja",
        "Titre japonais original (« Mujura no Kamen »)",
    ),
    (
        "the-legend-of-zelda-the-wind-waker",
        "ORIGINAL",
        "ゼルダの伝説 風のタクト",
        "ja",
        "Titre japonais original (« Kaze no Takuto », baguette du vent)",
    ),
    (
        "the-legend-of-zelda-twilight-princess",
        "ORIGINAL",
        "ゼルダの伝説 トワイライトプリンセス",
        "ja",
        "Titre japonais original",
    ),
    (
        "the-legend-of-zelda-a-link-to-the-past",
        "ORIGINAL",
        "ゼルダの伝説 神々のトライフォース",
        "ja",
        "Titre japonais original (« Kamigami no Triforce », Triforce des dieux)",
    ),
    # Nintendo — Mario
    (
        "super-mario-bros-wonder",
        "ORIGINAL",
        "スーパーマリオブラザーズ ワンダー",
        "ja",
        "Titre japonais original",
    ),
    (
        "super-mario-galaxy",
        "ORIGINAL",
        "スーパーマリオギャラクシー",
        "ja",
        "Titre japonais original",
    ),
    (
        "super-mario-galaxy-2",
        "ORIGINAL",
        "スーパーマリオギャラクシー2",
        "ja",
        "Titre japonais original",
    ),
    (
        "super-mario-64",
        "ORIGINAL",
        "スーパーマリオ64",
        "ja",
        "Titre japonais original",
    ),
    (
        "super-mario-sunshine",
        "ORIGINAL",
        "スーパーマリオサンシャイン",
        "ja",
        "Titre japonais original",
    ),
    (
        "super-mario-3d-world-bowsers-fury",
        "ORIGINAL",
        "スーパーマリオ3Dワールド + フューリーワールド",
        "ja",
        "Titre japonais original",
    ),
    # FromSoftware
    (
        "bloodborne",
        "ORIGINAL",
        "ブラッドボーン",
        "ja",
        "Titre japonais original (FromSoftware)",
    ),
    (
        "dark-souls-remastered",
        "ORIGINAL",
        "ダークソウル リマスタード",
        "ja",
        "Titre japonais original",
    ),
    # Atlus — Persona
    (
        "persona-3-reload",
        "ORIGINAL",
        "ペルソナ3 リロード",
        "ja",
        "Titre japonais original",
    ),
    (
        "persona-4-golden",
        "ORIGINAL",
        "ペルソナ4 ザ・ゴールデン",
        "ja",
        "Titre japonais original",
    ),
    # Bandai Namco — Tekken
    (
        "tekken-7",
        "ORIGINAL",
        "鉄拳7",
        "ja",
        "Titre japonais original (鉄拳 = « poing de fer »)",
    ),
    # SEGA — Sonic
    (
        "sonic-mania",
        "ORIGINAL",
        "ソニックマニア",
        "ja",
        "Titre japonais original",
    ),
    (
        "sonic-frontiers",
        "ORIGINAL",
        "ソニックフロンティア",
        "ja",
        "Titre japonais original",
    ),
    # Game Freak / Nintendo — Pokémon
    (
        "pokemon-sun",
        "ORIGINAL",
        "ポケットモンスター サン",
        "ja",
        "Titre japonais original",
    ),
    (
        "pokemon-gold",
        "ORIGINAL",
        "ポケットモンスター 金",
        "ja",
        "Titre japonais original (金 = « or »)",
    ),
    (
        "pokemon-red",
        "ORIGINAL",
        "ポケットモンスター 赤",
        "ja",
        "Titre japonais original (赤 = « rouge »)",
    ),
    # Team Ninja — Nioh
    (
        "nioh-2",
        "ORIGINAL",
        "仁王2",
        "ja",
        "Titre japonais original (仁王 = « roi bienveillant »)",
    ),
    # Crash Bandicoot — racines japonaises (Naughty Dog dev original mais série
    # repassée à Activision/Toys for Bob ; on skip car titre EN partout)
    # ---------- HISTORICAL & autres ----------
    (
        "fortnite",
        "HISTORICAL",
        "Fortnite: Save the World",
        "",
        "Nom complet à la sortie 2017 (avant l'ajout du mode Battle Royale qui a éclipsé l'original)",
    ),
]
