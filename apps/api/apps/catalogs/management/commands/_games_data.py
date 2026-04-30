"""Données de seed pour la commande seed_catalog : 100 jeux réels avec leurs
genres et franchises associés. Source de vérité unique pour les fixtures de démo.

Format : list[dict] avec les clés name, description, genres (list[str]), franchise (str).
Les noms de genres et franchises sont créés/upsertés par seed_catalog.
"""

# Liste exhaustive des genres référencés. Tous sont upsertés par la commande
# (idempotent via slug).
GENRE_NAMES: list[str] = [
    # Genres généralistes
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
    # Genres spécifiques pour couvrir le catalogue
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


GAMES: list[dict] = [
    # === RPG / Open World ===
    {
        "name": "The Witcher 3: Wild Hunt",
        "description": "Open-world action RPG following Geralt of Rivia in a dark fantasy world.",
        "genres": ["RPG", "Open World", "Action-Adventure"],
        "franchise": "The Witcher",
    },
    {
        "name": "Cyberpunk 2077",
        "description": "First-person open-world RPG set in the dystopian Night City.",
        "genres": ["RPG", "Open World", "FPS"],
        "franchise": "Cyberpunk",
    },
    {
        "name": "The Elder Scrolls V: Skyrim",
        "description": "Iconic open-world fantasy RPG with dragons, magic, and endless quests.",
        "genres": ["RPG", "Open World", "Adventure"],
        "franchise": "The Elder Scrolls",
    },
    {
        "name": "Fallout 4",
        "description": "Post-apocalyptic open-world RPG set in the ruins of Boston.",
        "genres": ["RPG", "Open World", "FPS"],
        "franchise": "Fallout",
    },
    {
        "name": "Mass Effect 2",
        "description": "Sci-fi action RPG with squad-based combat and branching narrative.",
        "genres": ["RPG", "Action"],
        "franchise": "Mass Effect",
    },
    {
        "name": "Baldur's Gate 3",
        "description": "Tactical D&D 5e RPG with deep choices and turn-based combat.",
        "genres": ["RPG", "Tactical", "Adventure"],
        "franchise": "Baldur's Gate",
    },
    {
        "name": "Dragon Age: Inquisition",
        "description": "Epic fantasy RPG where you lead the Inquisition against demons.",
        "genres": ["RPG", "Adventure"],
        "franchise": "Dragon Age",
    },
    {
        "name": "Divinity: Original Sin 2",
        "description": "Co-op turn-based RPG with elemental combat and a rich storyline.",
        "genres": ["RPG", "Tactical"],
        "franchise": "Divinity",
    },
    {
        "name": "Final Fantasy VII Remake",
        "description": "Reimagining of the classic JRPG with real-time action combat.",
        "genres": ["RPG", "Action"],
        "franchise": "Final Fantasy",
    },
    {
        "name": "Persona 5 Royal",
        "description": "Stylish JRPG mixing dungeon-crawling with high-school life simulation.",
        "genres": ["RPG", "Visual Novel"],
        "franchise": "Persona",
    },
    {
        "name": "Pokémon Scarlet",
        "description": "First fully open-world entry in the Pokémon series, set in Paldea.",
        "genres": ["RPG", "Open World", "Adventure"],
        "franchise": "Pokémon",
    },
    {
        "name": "Diablo IV",
        "description": "Dark gothic action RPG with online co-op dungeon-crawling.",
        "genres": ["RPG", "Hack and Slash", "Action"],
        "franchise": "Diablo",
    },
    {
        "name": "Path of Exile",
        "description": "Free-to-play ARPG with deep skill-tree customization.",
        "genres": ["RPG", "Hack and Slash", "MMO"],
        "franchise": "Path of Exile",
    },
    {
        "name": "Genshin Impact",
        "description": "Anime-inspired open-world action RPG with elemental combat.",
        "genres": ["RPG", "Open World", "Action"],
        "franchise": "Genshin Impact",
    },
    # === FPS / Shooter ===
    {
        "name": "DOOM Eternal",
        "description": "Frenetic first-person shooter against the demonic forces of Hell.",
        "genres": ["FPS", "Action"],
        "franchise": "Doom",
    },
    {
        "name": "Half-Life: Alyx",
        "description": "VR first-person shooter set between Half-Life 1 and 2.",
        "genres": ["FPS", "Adventure"],
        "franchise": "Half-Life",
    },
    {
        "name": "Counter-Strike 2",
        "description": "Tactical 5v5 competitive shooter, the flagship of esports.",
        "genres": ["FPS", "Tactical"],
        "franchise": "Counter-Strike",
    },
    {
        "name": "Call of Duty: Modern Warfare III",
        "description": "Modern military FPS with cinematic campaign and multiplayer.",
        "genres": ["FPS", "Action"],
        "franchise": "Call of Duty",
    },
    {
        "name": "Apex Legends",
        "description": "Hero-based battle royale with tight gunplay and unique abilities.",
        "genres": ["FPS", "Battle Royale", "Hero Shooter"],
        "franchise": "Apex Legends",
    },
    {
        "name": "Overwatch 2",
        "description": "Team-based hero shooter with diverse characters and 5v5 modes.",
        "genres": ["FPS", "Hero Shooter"],
        "franchise": "Overwatch",
    },
    {
        "name": "Titanfall 2",
        "description": "Fast-paced FPS with wall-running pilots and giant mech Titans.",
        "genres": ["FPS", "Action"],
        "franchise": "Titanfall",
    },
    {
        "name": "BioShock Infinite",
        "description": "Narrative-driven FPS in the floating city of Columbia.",
        "genres": ["FPS", "Adventure"],
        "franchise": "BioShock",
    },
    # === Action / Adventure ===
    {
        "name": "The Legend of Zelda: Breath of the Wild",
        "description": "Open-world reinvention of the Zelda formula on Hyrule.",
        "genres": ["Action-Adventure", "Open World", "RPG"],
        "franchise": "The Legend of Zelda",
    },
    {
        "name": "The Legend of Zelda: Tears of the Kingdom",
        "description": "Sequel to BotW with sky islands and creative crafting.",
        "genres": ["Action-Adventure", "Open World", "RPG"],
        "franchise": "The Legend of Zelda",
    },
    {
        "name": "God of War",
        "description": "Norse mythology reboot following Kratos and his son Atreus.",
        "genres": ["Action-Adventure", "Hack and Slash"],
        "franchise": "God of War",
    },
    {
        "name": "God of War Ragnarök",
        "description": "Epic conclusion to the Norse saga with Kratos and Atreus.",
        "genres": ["Action-Adventure", "Hack and Slash"],
        "franchise": "God of War",
    },
    {
        "name": "The Last of Us Part II",
        "description": "Brutal post-apocalyptic narrative-driven action game.",
        "genres": ["Action-Adventure", "Survival", "Stealth"],
        "franchise": "The Last of Us",
    },
    {
        "name": "Uncharted 4: A Thief's End",
        "description": "Cinematic globe-trotting adventure with treasure hunter Nathan Drake.",
        "genres": ["Action-Adventure", "Action"],
        "franchise": "Uncharted",
    },
    {
        "name": "Red Dead Redemption 2",
        "description": "Sprawling open-world Western about an outlaw gang in 1899.",
        "genres": ["Action-Adventure", "Open World"],
        "franchise": "Red Dead Redemption",
    },
    {
        "name": "Grand Theft Auto V",
        "description": "Iconic crime sandbox following three protagonists in Los Santos.",
        "genres": ["Action-Adventure", "Open World"],
        "franchise": "Grand Theft Auto",
    },
    {
        "name": "Marvel's Spider-Man",
        "description": "Open-world superhero adventure web-slinging through New York.",
        "genres": ["Action-Adventure", "Open World"],
        "franchise": "Spider-Man",
    },
    {
        "name": "Horizon Forbidden West",
        "description": "Post-apocalyptic open world with robotic dinosaurs and tribal cultures.",
        "genres": ["Action-Adventure", "Open World", "RPG"],
        "franchise": "Horizon",
    },
    {
        "name": "Death Stranding",
        "description": "Surreal sci-fi delivery game from Hideo Kojima.",
        "genres": ["Action-Adventure", "Open World"],
        "franchise": "Death Stranding",
    },
    {
        "name": "Metal Gear Solid V: The Phantom Pain",
        "description": "Open-world stealth-action espionage in Soviet-era Afghanistan.",
        "genres": ["Stealth", "Open World", "Action"],
        "franchise": "Metal Gear",
    },
    # === Souls-like / Hack and Slash ===
    {
        "name": "Elden Ring",
        "description": "Open-world soulslike from FromSoftware in a dark fantasy realm.",
        "genres": ["Souls-like", "RPG", "Open World"],
        "franchise": "Elden Ring",
    },
    {
        "name": "Dark Souls III",
        "description": "Punishing soulslike action RPG in a decaying medieval world.",
        "genres": ["Souls-like", "RPG", "Action"],
        "franchise": "Dark Souls",
    },
    {
        "name": "Sekiro: Shadows Die Twice",
        "description": "Stealth-action soulslike set in a fictionalized Sengoku-era Japan.",
        "genres": ["Souls-like", "Action"],
        "franchise": "Sekiro",
    },
    {
        "name": "Bloodborne",
        "description": "Gothic horror action RPG with lightning-fast combat.",
        "genres": ["Souls-like", "RPG", "Horror"],
        "franchise": "Bloodborne",
    },
    {
        "name": "Devil May Cry 5",
        "description": "Stylish character-action game with three demon hunters.",
        "genres": ["Hack and Slash", "Action"],
        "franchise": "Devil May Cry",
    },
    {
        "name": "Bayonetta 3",
        "description": "Witch-with-attitude character-action across multiple universes.",
        "genres": ["Hack and Slash", "Action"],
        "franchise": "Bayonetta",
    },
    {
        "name": "Lies of P",
        "description": "Soulslike retelling of Pinocchio in a Belle Époque setting.",
        "genres": ["Souls-like", "Action"],
        "franchise": "Lies of P",
    },
    {
        "name": "Nioh 2",
        "description": "Yokai-infused soulslike set in feudal Japan.",
        "genres": ["Souls-like", "RPG", "Action"],
        "franchise": "Nioh",
    },
    {
        "name": "Hollow Knight",
        "description": "Beautifully drawn metroidvania set in the ruined kingdom of Hallownest.",
        "genres": ["Metroidvania", "Indie", "Platformer"],
        "franchise": "Hollow Knight",
    },
    {
        "name": "Hollow Knight: Silksong",
        "description": "Sequel to Hollow Knight starring Hornet in a new kingdom.",
        "genres": ["Metroidvania", "Indie", "Platformer"],
        "franchise": "Hollow Knight",
    },
    # === Platformer ===
    {
        "name": "Super Mario Odyssey",
        "description": "3D platformer where Mario explores diverse kingdoms with Cappy.",
        "genres": ["Platformer", "Adventure"],
        "franchise": "Super Mario",
    },
    {
        "name": "Super Mario Bros. Wonder",
        "description": "Vibrant 2D Mario platformer with reality-bending Wonder Effects.",
        "genres": ["Platformer"],
        "franchise": "Super Mario",
    },
    {
        "name": "Crash Bandicoot 4: It's About Time",
        "description": "Return of the iconic 90s platformer with brand-new dimensions.",
        "genres": ["Platformer", "Adventure"],
        "franchise": "Crash Bandicoot",
    },
    {
        "name": "Sonic Frontiers",
        "description": "Open-zone Sonic adventure with high-speed exploration.",
        "genres": ["Platformer", "Open World", "Action"],
        "franchise": "Sonic the Hedgehog",
    },
    {
        "name": "Celeste",
        "description": "Tight precision platformer about climbing a mountain and mental health.",
        "genres": ["Platformer", "Indie"],
        "franchise": "Celeste",
    },
    {
        "name": "Astro Bot",
        "description": "Charming 3D platformer showcasing PlayStation history.",
        "genres": ["Platformer", "Adventure"],
        "franchise": "Astro Bot",
    },
    {
        "name": "Rayman Legends",
        "description": "Hand-drawn 2D platformer with co-op chaos and musical levels.",
        "genres": ["Platformer", "Adventure"],
        "franchise": "Rayman",
    },
    {
        "name": "Cuphead",
        "description": "Run-and-gun platformer with hand-drawn 1930s cartoon visuals.",
        "genres": ["Platformer", "Indie", "Action"],
        "franchise": "Cuphead",
    },
    {
        "name": "Ori and the Will of the Wisps",
        "description": "Lyrical metroidvania with stunning visuals and emotional storytelling.",
        "genres": ["Metroidvania", "Platformer", "Indie"],
        "franchise": "Ori",
    },
    # === Strategy / Tactical ===
    {
        "name": "Civilization VI",
        "description": "Build an empire to stand the test of time in turn-based 4X.",
        "genres": ["Strategy"],
        "franchise": "Civilization",
    },
    {
        "name": "XCOM 2",
        "description": "Tactical turn-based combat against an alien occupation.",
        "genres": ["Strategy", "Tactical"],
        "franchise": "XCOM",
    },
    {
        "name": "StarCraft II",
        "description": "Sci-fi real-time strategy with three asymmetric factions.",
        "genres": ["Strategy"],
        "franchise": "StarCraft",
    },
    {
        "name": "Age of Empires IV",
        "description": "Historical RTS spanning medieval civilizations.",
        "genres": ["Strategy"],
        "franchise": "Age of Empires",
    },
    {
        "name": "Total War: Warhammer III",
        "description": "Massive strategy game blending Total War with Warhammer Fantasy.",
        "genres": ["Strategy", "Tactical"],
        "franchise": "Total War",
    },
    {
        "name": "Stellaris",
        "description": "Grand-strategy space 4X with deep diplomacy and emergent stories.",
        "genres": ["Strategy", "Simulation"],
        "franchise": "Stellaris",
    },
    {
        "name": "Fire Emblem: Three Houses",
        "description": "Tactical RPG mixing turn-based battles with academy life.",
        "genres": ["Tactical", "RPG"],
        "franchise": "Fire Emblem",
    },
    {
        "name": "Into the Breach",
        "description": "Compact tactical turn-based mech combat with perfect-information design.",
        "genres": ["Tactical", "Strategy", "Indie"],
        "franchise": "Into the Breach",
    },
    {
        "name": "Crusader Kings III",
        "description": "Medieval grand-strategy with dynasties, intrigue, and roleplay.",
        "genres": ["Strategy", "RPG"],
        "franchise": "Crusader Kings",
    },
    # === Sports / Racing ===
    {
        "name": "EA Sports FC 24",
        "description": "Football simulation rebranded from FIFA, with HyperMotionV tech.",
        "genres": ["Sports", "Simulation"],
        "franchise": "EA Sports FC",
    },
    {
        "name": "FIFA 23",
        "description": "Last entry of the FIFA-branded series with HyperMotion2.",
        "genres": ["Sports", "Simulation"],
        "franchise": "FIFA",
    },
    {
        "name": "NBA 2K24",
        "description": "Annual basketball simulation with deep career mode.",
        "genres": ["Sports", "Simulation"],
        "franchise": "NBA 2K",
    },
    {
        "name": "Forza Horizon 5",
        "description": "Open-world arcade racer set in a vibrant Mexico.",
        "genres": ["Racing", "Open World"],
        "franchise": "Forza",
    },
    {
        "name": "Gran Turismo 7",
        "description": "Realistic racing simulator with hundreds of licensed cars.",
        "genres": ["Racing", "Simulation", "Sports"],
        "franchise": "Gran Turismo",
    },
    {
        "name": "Mario Kart 8 Deluxe",
        "description": "The definitive kart racer with Nintendo's iconic cast.",
        "genres": ["Racing"],
        "franchise": "Mario Kart",
    },
    {
        "name": "Rocket League",
        "description": "Soccer with rocket-powered cars, easy to learn, hard to master.",
        "genres": ["Sports", "Racing"],
        "franchise": "Rocket League",
    },
    # === Indie / Roguelike ===
    {
        "name": "Hades",
        "description": "Greek-mythology roguelike about escaping the Underworld.",
        "genres": ["Roguelike", "Indie", "Action"],
        "franchise": "Hades",
    },
    {
        "name": "Hades II",
        "description": "Sequel to Hades following Princess Melinoë against Chronos.",
        "genres": ["Roguelike", "Indie", "Action"],
        "franchise": "Hades",
    },
    {
        "name": "Dead Cells",
        "description": "Side-scrolling roguelite metroidvania with tight combat.",
        "genres": ["Roguelike", "Metroidvania", "Indie"],
        "franchise": "Dead Cells",
    },
    {
        "name": "Stardew Valley",
        "description": "Farming sim with romance, dungeons, and small-town charm.",
        "genres": ["Simulation", "RPG", "Indie"],
        "franchise": "Stardew Valley",
    },
    {
        "name": "Undertale",
        "description": "Subversive RPG where you can spare every monster.",
        "genres": ["RPG", "Indie", "Adventure"],
        "franchise": "Undertale",
    },
    {
        "name": "Slay the Spire",
        "description": "Deck-building roguelike that defined the genre.",
        "genres": ["Card Game", "Roguelike", "Indie"],
        "franchise": "Slay the Spire",
    },
    {
        "name": "Risk of Rain 2",
        "description": "3D third-person roguelike shooter with exponential power scaling.",
        "genres": ["Roguelike", "Action", "Indie"],
        "franchise": "Risk of Rain",
    },
    {
        "name": "Cult of the Lamb",
        "description": "Mix of village-management and dungeon-crawling roguelite.",
        "genres": ["Roguelike", "Simulation", "Indie"],
        "franchise": "Cult of the Lamb",
    },
    # === Simulation / Sandbox ===
    {
        "name": "The Sims 4",
        "description": "Life simulation where you create households and tell stories.",
        "genres": ["Simulation"],
        "franchise": "The Sims",
    },
    {
        "name": "Animal Crossing: New Horizons",
        "description": "Cozy island life sim where time flows in real-world rhythm.",
        "genres": ["Simulation"],
        "franchise": "Animal Crossing",
    },
    {
        "name": "Minecraft",
        "description": "The definitive sandbox of block-based building and survival.",
        "genres": ["Sandbox", "Survival", "Adventure"],
        "franchise": "Minecraft",
    },
    {
        "name": "Terraria",
        "description": "2D sandbox of exploration, combat, and crafting in procedural worlds.",
        "genres": ["Sandbox", "Survival", "Indie"],
        "franchise": "Terraria",
    },
    {
        "name": "Cities: Skylines II",
        "description": "Modern city-builder with detailed economic simulation.",
        "genres": ["Simulation", "Strategy"],
        "franchise": "Cities: Skylines",
    },
    {
        "name": "Microsoft Flight Simulator 2024",
        "description": "Hyper-realistic flight sim covering the entire globe.",
        "genres": ["Simulation", "Sports"],
        "franchise": "Microsoft Flight Simulator",
    },
    {
        "name": "Kerbal Space Program",
        "description": "Build rockets and conquer the solar system with green-skinned engineers.",
        "genres": ["Simulation", "Indie"],
        "franchise": "Kerbal Space Program",
    },
    # === Horror / Survival ===
    {
        "name": "Resident Evil 4 (Remake)",
        "description": "Modernized remake of the genre-defining survival horror classic.",
        "genres": ["Horror", "Survival", "Action"],
        "franchise": "Resident Evil",
    },
    {
        "name": "Resident Evil Village",
        "description": "First-person survival horror in a Carpathian village of monsters.",
        "genres": ["Horror", "Survival", "FPS"],
        "franchise": "Resident Evil",
    },
    {
        "name": "Silent Hill 2 (Remake)",
        "description": "Psychological horror remake exploring guilt and trauma.",
        "genres": ["Horror", "Adventure"],
        "franchise": "Silent Hill",
    },
    {
        "name": "Dead Space (Remake)",
        "description": "Sci-fi survival horror aboard the doomed USG Ishimura.",
        "genres": ["Horror", "Survival", "Action"],
        "franchise": "Dead Space",
    },
    {
        "name": "Alien: Isolation",
        "description": "Stealth horror against a single relentless Xenomorph.",
        "genres": ["Horror", "Stealth", "Survival"],
        "franchise": "Alien",
    },
    {
        "name": "Subnautica",
        "description": "Underwater survival exploration on an alien ocean planet.",
        "genres": ["Survival", "Adventure", "Indie"],
        "franchise": "Subnautica",
    },
    {
        "name": "Phasmophobia",
        "description": "Co-op ghost-hunting horror with voice recognition.",
        "genres": ["Horror", "Survival", "Indie"],
        "franchise": "Phasmophobia",
    },
    # === Battle Royale / Fighting / Multiplayer ===
    {
        "name": "Fortnite",
        "description": "Battle royale phenomenon with building mechanics and ever-evolving seasons.",
        "genres": ["Battle Royale", "Sandbox", "Action"],
        "franchise": "Fortnite",
    },
    {
        "name": "Tekken 8",
        "description": "3D fighting game with iron-fist tournament's modern roster.",
        "genres": ["Fighting", "Action"],
        "franchise": "Tekken",
    },
    {
        "name": "Street Fighter 6",
        "description": "Classic 2D fighter with stylish modern controls and World Tour mode.",
        "genres": ["Fighting", "Action"],
        "franchise": "Street Fighter",
    },
    {
        "name": "Super Smash Bros. Ultimate",
        "description": "Crossover fighting game with every Smash character ever.",
        "genres": ["Fighting", "Platformer"],
        "franchise": "Super Smash Bros.",
    },
    {
        "name": "Mortal Kombat 1",
        "description": "Reboot of the iconic gory fighting franchise.",
        "genres": ["Fighting", "Action"],
        "franchise": "Mortal Kombat",
    },
    {
        "name": "Valorant",
        "description": "Tactical hero shooter mixing Counter-Strike and Overwatch.",
        "genres": ["FPS", "Tactical", "Hero Shooter"],
        "franchise": "Valorant",
    },
    {
        "name": "League of Legends",
        "description": "The flagship MOBA, defining team-based competitive PC gaming.",
        "genres": ["Strategy", "MMO"],
        "franchise": "League of Legends",
    },
    {
        "name": "Final Fantasy XIV",
        "description": "Critically acclaimed MMORPG with sprawling expansions.",
        "genres": ["MMO", "RPG"],
        "franchise": "Final Fantasy",
    },
    {
        "name": "Monster Hunter: World",
        "description": "Cooperative action-RPG hunting massive beasts in living ecosystems.",
        "genres": ["Action", "RPG", "Adventure"],
        "franchise": "Monster Hunter",
    },
    # ════════════════════════════════════════════════════════════════════════
    # EXTENSIONS PAR FRANCHISE — entrées additionnelles pour faciliter les
    # tests de filtre/pagination par franchise. Toutes utilisent une franchise
    # déjà déclarée plus haut.
    # ════════════════════════════════════════════════════════════════════════
    # --- Final Fantasy ---
    {
        "name": "Final Fantasy VI",
        "description": "Pixel-art JRPG widely regarded as a pinnacle of the series.",
        "genres": ["RPG", "Adventure"],
        "franchise": "Final Fantasy",
    },
    {
        "name": "Final Fantasy IX",
        "description": "Return-to-roots JRPG with a fairytale tone and four-character parties.",
        "genres": ["RPG", "Adventure"],
        "franchise": "Final Fantasy",
    },
    {
        "name": "Final Fantasy X",
        "description": "Linear JRPG with conditional turn-based combat and emotional story.",
        "genres": ["RPG", "Adventure"],
        "franchise": "Final Fantasy",
    },
    {
        "name": "Final Fantasy XII",
        "description": "Real-time JRPG with the gambit system in the world of Ivalice.",
        "genres": ["RPG", "Adventure"],
        "franchise": "Final Fantasy",
    },
    {
        "name": "Final Fantasy XV",
        "description": "Open-world JRPG following Prince Noctis and his road-trip companions.",
        "genres": ["RPG", "Open World", "Action"],
        "franchise": "Final Fantasy",
    },
    {
        "name": "Final Fantasy XVI",
        "description": "Action-driven JRPG with politically charged story and Eikon battles.",
        "genres": ["RPG", "Action"],
        "franchise": "Final Fantasy",
    },
    # --- The Legend of Zelda ---
    {
        "name": "The Legend of Zelda: Ocarina of Time",
        "description": "Genre-defining 3D action-adventure that shaped a generation of games.",
        "genres": ["Action-Adventure", "Adventure"],
        "franchise": "The Legend of Zelda",
    },
    {
        "name": "The Legend of Zelda: Majora's Mask",
        "description": "Dark, time-loop sequel to Ocarina of Time set in Termina.",
        "genres": ["Action-Adventure", "Adventure"],
        "franchise": "The Legend of Zelda",
    },
    {
        "name": "The Legend of Zelda: The Wind Waker",
        "description": "Cel-shaded seafaring adventure across the Great Sea.",
        "genres": ["Action-Adventure", "Adventure"],
        "franchise": "The Legend of Zelda",
    },
    {
        "name": "The Legend of Zelda: Twilight Princess",
        "description": "Darker-toned 3D Zelda with the wolf transformation.",
        "genres": ["Action-Adventure", "Adventure"],
        "franchise": "The Legend of Zelda",
    },
    {
        "name": "The Legend of Zelda: A Link to the Past",
        "description": "16-bit top-down classic that defined the Zelda formula.",
        "genres": ["Action-Adventure", "Adventure"],
        "franchise": "The Legend of Zelda",
    },
    # --- Super Mario ---
    {
        "name": "Super Mario Galaxy",
        "description": "3D platformer with gravity-defying spherical worlds and orchestral score.",
        "genres": ["Platformer", "Adventure"],
        "franchise": "Super Mario",
    },
    {
        "name": "Super Mario Galaxy 2",
        "description": "Sequel to Galaxy with Yoshi and even more inventive levels.",
        "genres": ["Platformer", "Adventure"],
        "franchise": "Super Mario",
    },
    {
        "name": "Super Mario 64",
        "description": "Pioneering 3D platformer that defined the genre on N64.",
        "genres": ["Platformer", "Adventure"],
        "franchise": "Super Mario",
    },
    {
        "name": "Super Mario Sunshine",
        "description": "Tropical 3D Mario with FLUDD water-jetpack mechanics.",
        "genres": ["Platformer", "Adventure"],
        "franchise": "Super Mario",
    },
    {
        "name": "Super Mario 3D World + Bowser's Fury",
        "description": "Multiplayer 3D Mario plus an open-world Bowser's Fury campaign.",
        "genres": ["Platformer", "Adventure"],
        "franchise": "Super Mario",
    },
    # --- Resident Evil ---
    {
        "name": "Resident Evil 2 (Remake)",
        "description": "Acclaimed remake of the 1998 Raccoon City survival horror.",
        "genres": ["Horror", "Survival", "Action"],
        "franchise": "Resident Evil",
    },
    {
        "name": "Resident Evil 3 (Remake)",
        "description": "Remake of Nemesis-fueled Resident Evil 3.",
        "genres": ["Horror", "Survival", "Action"],
        "franchise": "Resident Evil",
    },
    {
        "name": "Resident Evil 7: Biohazard",
        "description": "First-person reboot focused on stalker horror in the Baker estate.",
        "genres": ["Horror", "Survival", "FPS"],
        "franchise": "Resident Evil",
    },
    {
        "name": "Resident Evil Zero",
        "description": "Prequel set on a doomed train with two-character partner system.",
        "genres": ["Horror", "Survival"],
        "franchise": "Resident Evil",
    },
    # --- God of War ---
    {
        "name": "God of War (2005)",
        "description": "Original Greek mythology hack-and-slash that launched the franchise.",
        "genres": ["Action-Adventure", "Hack and Slash"],
        "franchise": "God of War",
    },
    {
        "name": "God of War II",
        "description": "PS2 sequel where Kratos battles Olympian gods.",
        "genres": ["Action-Adventure", "Hack and Slash"],
        "franchise": "God of War",
    },
    {
        "name": "God of War III",
        "description": "Climactic finale to the Greek saga of Kratos.",
        "genres": ["Action-Adventure", "Hack and Slash"],
        "franchise": "God of War",
    },
    # --- Pokémon ---
    {
        "name": "Pokémon Sword",
        "description": "Galar-region adventure with Dynamax raids.",
        "genres": ["RPG", "Adventure"],
        "franchise": "Pokémon",
    },
    {
        "name": "Pokémon Legends: Arceus",
        "description": "Open-world reinvention of Pokémon set in ancient Hisui.",
        "genres": ["RPG", "Open World", "Action"],
        "franchise": "Pokémon",
    },
    {
        "name": "Pokémon Sun",
        "description": "Tropical Alola region adventure with Z-Moves.",
        "genres": ["RPG", "Adventure"],
        "franchise": "Pokémon",
    },
    {
        "name": "Pokémon Gold",
        "description": "Game Boy Color sequel introducing day-night cycle and breeding.",
        "genres": ["RPG", "Adventure"],
        "franchise": "Pokémon",
    },
    {
        "name": "Pokémon Red",
        "description": "Original Game Boy Pokémon adventure that started it all.",
        "genres": ["RPG", "Adventure"],
        "franchise": "Pokémon",
    },
    # --- Call of Duty ---
    {
        "name": "Call of Duty: Modern Warfare 2 (2009)",
        "description": "Iconic military shooter campaign and competitive multiplayer.",
        "genres": ["FPS", "Action"],
        "franchise": "Call of Duty",
    },
    {
        "name": "Call of Duty: Black Ops",
        "description": "Cold War-era spy thriller FPS with zombie mode.",
        "genres": ["FPS", "Action"],
        "franchise": "Call of Duty",
    },
    {
        "name": "Call of Duty: Black Ops II",
        "description": "Branching-narrative FPS spanning Cold War and near-future.",
        "genres": ["FPS", "Action"],
        "franchise": "Call of Duty",
    },
    {
        "name": "Call of Duty: WWII",
        "description": "Boots-on-the-ground return to the Second World War.",
        "genres": ["FPS", "Action"],
        "franchise": "Call of Duty",
    },
    {
        "name": "Call of Duty: Black Ops Cold War",
        "description": "Cold War-era FPS with branching campaign endings.",
        "genres": ["FPS", "Action"],
        "franchise": "Call of Duty",
    },
    # --- The Elder Scrolls ---
    {
        "name": "The Elder Scrolls III: Morrowind",
        "description": "Atmospheric open-world RPG set on the alien island of Vvardenfell.",
        "genres": ["RPG", "Open World", "Adventure"],
        "franchise": "The Elder Scrolls",
    },
    {
        "name": "The Elder Scrolls IV: Oblivion",
        "description": "Cyrodiil-set open-world RPG with the Imperial province in turmoil.",
        "genres": ["RPG", "Open World", "Adventure"],
        "franchise": "The Elder Scrolls",
    },
    {
        "name": "The Elder Scrolls Online",
        "description": "MMORPG version of The Elder Scrolls universe with multiplayer questing.",
        "genres": ["MMO", "RPG", "Open World"],
        "franchise": "The Elder Scrolls",
    },
    # --- Mass Effect ---
    {
        "name": "Mass Effect",
        "description": "Original sci-fi RPG introducing Commander Shepard and the Reaper threat.",
        "genres": ["RPG", "Action"],
        "franchise": "Mass Effect",
    },
    {
        "name": "Mass Effect 3",
        "description": "Climactic finale of the Shepard trilogy against the Reapers.",
        "genres": ["RPG", "Action"],
        "franchise": "Mass Effect",
    },
    {
        "name": "Mass Effect Legendary Edition",
        "description": "Remastered collection of the original Shepard trilogy.",
        "genres": ["RPG", "Action"],
        "franchise": "Mass Effect",
    },
    # --- Dragon Age ---
    {
        "name": "Dragon Age: Origins",
        "description": "Tactical fantasy RPG with deep companion stories.",
        "genres": ["RPG", "Tactical"],
        "franchise": "Dragon Age",
    },
    {
        "name": "Dragon Age II",
        "description": "Personal-scale RPG following Hawke across a decade in Kirkwall.",
        "genres": ["RPG", "Action"],
        "franchise": "Dragon Age",
    },
    # --- Persona ---
    {
        "name": "Persona 3 Reload",
        "description": "Modern remake of the dark high-school JRPG with Tartarus dungeon.",
        "genres": ["RPG", "Visual Novel"],
        "franchise": "Persona",
    },
    {
        "name": "Persona 4 Golden",
        "description": "Murder-mystery JRPG in rural Inaba, with social-link mechanics.",
        "genres": ["RPG", "Visual Novel"],
        "franchise": "Persona",
    },
    # --- Half-Life ---
    {
        "name": "Half-Life",
        "description": "Genre-defining FPS that revolutionized narrative in shooters.",
        "genres": ["FPS", "Adventure"],
        "franchise": "Half-Life",
    },
    {
        "name": "Half-Life 2",
        "description": "Iconic FPS sequel introducing the Gravity Gun and City 17.",
        "genres": ["FPS", "Adventure"],
        "franchise": "Half-Life",
    },
    # --- BioShock ---
    {
        "name": "BioShock",
        "description": "Underwater dystopian FPS in the city of Rapture.",
        "genres": ["FPS", "Adventure", "Horror"],
        "franchise": "BioShock",
    },
    # --- Diablo ---
    {
        "name": "Diablo II: Resurrected",
        "description": "Faithful remaster of the genre-defining hack-and-slash classic.",
        "genres": ["RPG", "Hack and Slash", "Action"],
        "franchise": "Diablo",
    },
    {
        "name": "Diablo III",
        "description": "Action RPG with online seasons and challenging endgame.",
        "genres": ["RPG", "Hack and Slash", "Action"],
        "franchise": "Diablo",
    },
    # --- The Witcher ---
    {
        "name": "The Witcher",
        "description": "Original action RPG introducing Geralt to a wider audience.",
        "genres": ["RPG", "Action-Adventure"],
        "franchise": "The Witcher",
    },
    {
        "name": "The Witcher 2: Assassins of Kings",
        "description": "Politically charged sequel with branching narrative paths.",
        "genres": ["RPG", "Action-Adventure"],
        "franchise": "The Witcher",
    },
    # --- Forza ---
    {
        "name": "Forza Motorsport",
        "description": "Modern circuit racing simulator with extensive licensed cars.",
        "genres": ["Racing", "Simulation", "Sports"],
        "franchise": "Forza",
    },
    {
        "name": "Forza Horizon 4",
        "description": "Open-world arcade racer set in a stylized Britain with seasons.",
        "genres": ["Racing", "Open World"],
        "franchise": "Forza",
    },
    # --- Gran Turismo ---
    {
        "name": "Gran Turismo Sport",
        "description": "Esports-focused racing simulator with FIA partnership.",
        "genres": ["Racing", "Simulation", "Sports"],
        "franchise": "Gran Turismo",
    },
    # --- Mario Kart ---
    {
        "name": "Mario Kart 7",
        "description": "3DS karting with hang-gliders and underwater driving.",
        "genres": ["Racing"],
        "franchise": "Mario Kart",
    },
    # --- Tekken ---
    {
        "name": "Tekken 7",
        "description": "Iconic 3D fighter concluding the Mishima feud.",
        "genres": ["Fighting", "Action"],
        "franchise": "Tekken",
    },
    # --- Street Fighter ---
    {
        "name": "Street Fighter V",
        "description": "Tournament-staple 2D fighter with V-Trigger system.",
        "genres": ["Fighting", "Action"],
        "franchise": "Street Fighter",
    },
    # --- Mortal Kombat ---
    {
        "name": "Mortal Kombat 11",
        "description": "Brutal fighter with cinematic story and time-travel narrative.",
        "genres": ["Fighting", "Action"],
        "franchise": "Mortal Kombat",
    },
    # --- Counter-Strike ---
    {
        "name": "Counter-Strike: Global Offensive",
        "description": "Decade-defining tactical 5v5 competitive shooter.",
        "genres": ["FPS", "Tactical"],
        "franchise": "Counter-Strike",
    },
    # --- Civilization ---
    {
        "name": "Civilization V",
        "description": "Hex-grid 4X strategy that modernized the formula.",
        "genres": ["Strategy"],
        "franchise": "Civilization",
    },
    # --- XCOM ---
    {
        "name": "XCOM: Enemy Unknown",
        "description": "Squad-tactics reboot of the alien-defense classic.",
        "genres": ["Strategy", "Tactical"],
        "franchise": "XCOM",
    },
    # --- Total War ---
    {
        "name": "Total War: Three Kingdoms",
        "description": "Three Kingdoms-era China grand strategy with hero generals.",
        "genres": ["Strategy", "Tactical"],
        "franchise": "Total War",
    },
    # --- Fire Emblem ---
    {
        "name": "Fire Emblem Engage",
        "description": "Tactical RPG calling on heroes from past games via Emblem rings.",
        "genres": ["Tactical", "RPG"],
        "franchise": "Fire Emblem",
    },
    # --- Dark Souls ---
    {
        "name": "Dark Souls Remastered",
        "description": "The original soulslike that started the genre, remastered.",
        "genres": ["Souls-like", "RPG", "Action"],
        "franchise": "Dark Souls",
    },
    # --- Devil May Cry ---
    {
        "name": "Devil May Cry 4",
        "description": "Stylish action with new protagonist Nero alongside Dante.",
        "genres": ["Hack and Slash", "Action"],
        "franchise": "Devil May Cry",
    },
    # --- Animal Crossing ---
    {
        "name": "Animal Crossing: New Leaf",
        "description": "Become mayor of a charming town on the 3DS.",
        "genres": ["Simulation"],
        "franchise": "Animal Crossing",
    },
    # --- The Sims ---
    {
        "name": "The Sims 3",
        "description": "Open-world life sim with seamless neighborhood exploration.",
        "genres": ["Simulation"],
        "franchise": "The Sims",
    },
    # --- Sonic ---
    {
        "name": "Sonic Mania",
        "description": "Pixel-perfect throwback to classic 16-bit Sonic.",
        "genres": ["Platformer", "Indie"],
        "franchise": "Sonic the Hedgehog",
    },
    # --- Metal Gear ---
    {
        "name": "Metal Gear Solid 3: Snake Eater",
        "description": "Cold War-era stealth prequel widely seen as the series peak.",
        "genres": ["Stealth", "Action"],
        "franchise": "Metal Gear",
    },
    # --- Crash Bandicoot ---
    {
        "name": "Crash Bandicoot N. Sane Trilogy",
        "description": "Remastered collection of the original PS1 trilogy.",
        "genres": ["Platformer", "Adventure"],
        "franchise": "Crash Bandicoot",
    },
    # --- Uncharted ---
    {
        "name": "Uncharted 2: Among Thieves",
        "description": "Globe-trotting Nathan Drake adventure widely considered a classic.",
        "genres": ["Action-Adventure", "Action"],
        "franchise": "Uncharted",
    },
    {
        "name": "Uncharted: The Lost Legacy",
        "description": "Spin-off following Chloe Frazer in India's Western Ghats.",
        "genres": ["Action-Adventure", "Action"],
        "franchise": "Uncharted",
    },
    # --- Grand Theft Auto ---
    {
        "name": "Grand Theft Auto: San Andreas",
        "description": "Sprawling 90s-set open-world following CJ across a fictional California.",
        "genres": ["Action-Adventure", "Open World"],
        "franchise": "Grand Theft Auto",
    },
    {
        "name": "Grand Theft Auto IV",
        "description": "Gritty open-world Liberty City crime drama starring Niko Bellic.",
        "genres": ["Action-Adventure", "Open World"],
        "franchise": "Grand Theft Auto",
    },
    # --- Spider-Man ---
    {
        "name": "Marvel's Spider-Man 2",
        "description": "Sequel pairing Peter Parker and Miles Morales against Venom.",
        "genres": ["Action-Adventure", "Open World"],
        "franchise": "Spider-Man",
    },
    # --- Horizon ---
    {
        "name": "Horizon Zero Dawn",
        "description": "Original adventure of huntress Aloy in a post-apocalyptic world.",
        "genres": ["Action-Adventure", "Open World", "RPG"],
        "franchise": "Horizon",
    },
]
