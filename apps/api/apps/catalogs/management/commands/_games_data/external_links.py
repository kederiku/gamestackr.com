"""Liens externes optionnels (Steam, GOG, official...) pour des jeux phares.

Le seeder génère automatiquement les liens Wikipedia FR et IGDB pour TOUS les
jeux du catalogue à partir du `name` et du `slug` (cf. seed_catalog.py
section 8ter). Ce dict ajoute par-dessus des liens spécifiques (Steam URLs
avec leur appID, sites officiels, GOG...) pour les jeux où on connaît la
référence canonique.

Format : `slug → [{"kind": "STEAM" | "EPIC" | ..., "url": "https://..."}]`
Le seeder est idempotent (get_or_create sur (game, kind)), donc rejouer ne
duplique pas.
"""

EXTERNAL_LINKS_OVERRIDES: dict[str, list[dict[str, str]]] = {
    # ---- RPG / Open World ----
    "the-witcher-3-wild-hunt": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/292030/"},
        {"kind": "GOG", "url": "https://www.gog.com/game/the_witcher_3_wild_hunt"},
    ],
    "cyberpunk-2077": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1091500/"},
        {"kind": "GOG", "url": "https://www.gog.com/game/cyberpunk_2077"},
        {"kind": "OFFICIAL", "url": "https://www.cyberpunk.net/"},
    ],
    "the-elder-scrolls-v-skyrim": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/489830/"},
    ],
    "fallout-4": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/377160/"},
    ],
    "baldurs-gate-3": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1086940/"},
        {"kind": "GOG", "url": "https://www.gog.com/game/baldurs_gate_iii"},
    ],
    "diablo-iv": [
        {"kind": "OFFICIAL", "url": "https://diablo4.blizzard.com/"},
    ],
    "path-of-exile": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/238960/"},
        {"kind": "OFFICIAL", "url": "https://www.pathofexile.com/"},
    ],
    "persona-5-royal": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1687950/"},
    ],

    # ---- Action / Adventure ----
    "elden-ring": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1245620/"},
    ],
    "dark-souls-iii": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/374320/"},
    ],
    "sekiro-shadows-die-twice": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/814380/"},
    ],
    "lies-of-p": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1627720/"},
    ],
    "nioh-2": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1325200/"},
    ],
    "hollow-knight": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/367520/"},
        {"kind": "OFFICIAL", "url": "https://www.hollowknight.com/"},
    ],
    "doom-eternal": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/782330/"},
    ],
    "half-life-2": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/220/"},
    ],
    "half-life-alyx": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/546560/"},
    ],

    # ---- Strategy / Sim ----
    "civilization-vi": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/289070/"},
    ],
    "civilization-v": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/8930/"},
    ],
    "xcom-2": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/268500/"},
    ],
    "stellaris": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/281990/"},
        {"kind": "OFFICIAL", "url": "https://www.paradoxinteractive.com/games/stellaris/"},
    ],
    "crusader-kings-iii": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1158310/"},
    ],
    "total-war-warhammer-iii": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1142710/"},
    ],

    # ---- Indé / Roguelike ----
    "hades": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1145360/"},
        {"kind": "OFFICIAL", "url": "https://www.supergiantgames.com/games/hades/"},
    ],
    "dead-cells": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/588650/"},
    ],
    "stardew-valley": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/413150/"},
        {"kind": "GOG", "url": "https://www.gog.com/game/stardew_valley"},
        {"kind": "OFFICIAL", "url": "https://www.stardewvalley.net/"},
    ],
    "slay-the-spire": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/646570/"},
    ],
    "risk-of-rain-2": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/632360/"},
    ],
    "celeste": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/504230/"},
    ],
    "cuphead": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/268910/"},
    ],
    "cult-of-the-lamb": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1313140/"},
    ],

    # ---- Sandbox / Survival ----
    "minecraft": [
        {"kind": "OFFICIAL", "url": "https://www.minecraft.net/"},
    ],
    "terraria": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/105600/"},
    ],
    "subnautica": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/264710/"},
    ],
    "kerbal-space-program": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/220200/"},
    ],

    # ---- Sports / Racing ----
    "forza-horizon-5": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1551360/"},
    ],
    "forza-horizon-4": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1293830/"},
    ],

    # ---- Horror ----
    "resident-evil-village": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1196590/"},
    ],
    "resident-evil-4-remake": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/2050650/"},
    ],
    "resident-evil-2-remake": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/883710/"},
    ],
    "alien-isolation": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/214490/"},
    ],
    "phasmophobia": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/739630/"},
    ],

    # ---- Fighting / Versus ----
    "tekken-8": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1778820/"},
    ],
    "street-fighter-6": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1364780/"},
    ],
    "mortal-kombat-1": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1971870/"},
    ],

    # ---- MMO / Live ----
    "final-fantasy-xiv": [
        {"kind": "OFFICIAL", "url": "https://eu.finalfantasyxiv.com/"},
    ],
    "monster-hunter-world": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/582010/"},
    ],
    "apex-legends": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1172470/"},
        {"kind": "OFFICIAL", "url": "https://www.ea.com/games/apex-legends"},
    ],
    "counter-strike-2": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/730/"},
    ],
    "valorant": [
        {"kind": "OFFICIAL", "url": "https://playvalorant.com/"},
    ],

    # ---- Spider-Man / Sony ----
    "marvels-spider-man": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1817070/"},
    ],
    "horizon-zero-dawn": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1151640/"},
    ],
    "death-stranding": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1850570/"},
    ],
    "god-of-war": [
        {"kind": "STEAM", "url": "https://store.steampowered.com/app/1593500/"},
    ],
}
