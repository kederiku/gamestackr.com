"""Données enrichies pour les studios flagships — country, dates, statut,
parent, timeline d'events, liens externes.

Ces ~20 entrées sont appliquées par seed_catalog en complément du seed
minimal de COMPANIES_DATA (qui injecte juste slug + name). Les studios
non listés ici gardent leurs valeurs par défaut (status=ACTIVE, autres
champs nullable).

Convention :
- `slug` correspond à un slug DÉJÀ présent dans COMPANIES_DATA — le seed
  étape "studios" met à jour la Company existante.
- `parent_slug` doit aussi être présent dans COMPANIES_DATA (sinon le
  parent reste null silencieusement).
- `events[i].related_slug` (optionnel) : slug d'une autre Company à
  pointer en `related_company` (ex: ACQUIRED par X).
- Tous les champs sont optionnels — on omet ce qu'on ne sait pas plutôt
  que d'inventer.
"""

STUDIOS_FLAGSHIP_DATA: list[dict] = [
    # ---- Japon ----
    {
        "slug": "fromsoftware",
        "country_code": "JP",
        "founded_year": 1986,
        "status": "ACTIVE",
        "description": (
            "Studio japonais reconnu pour ses jeux d'action exigeants "
            "— série Souls, Bloodborne, Sekiro, Elden Ring."
        ),
        "events": [
            {"year": 1986, "kind": "FOUNDED", "title": "Fondation à Tokyo"},
            {"year": 1994, "kind": "OTHER", "title": "Premier jeu — King's Field"},
            {"year": 2009, "kind": "OTHER", "title": "Sortie de Demon's Souls"},
        ],
        "external_links": [
            {"kind": "WIKIPEDIA", "url": "https://en.wikipedia.org/wiki/FromSoftware"},
            {"kind": "OFFICIAL", "url": "https://www.fromsoftware.jp/"},
        ],
    },
    {
        "slug": "capcom",
        "country_code": "JP",
        "founded_year": 1979,
        "status": "ACTIVE",
        "description": "Éditeur et développeur japonais — Street Fighter, Resident Evil, Monster Hunter, Devil May Cry.",
        "events": [
            {"year": 1979, "kind": "FOUNDED", "title": "Fondation à Osaka"},
            {"year": 1983, "kind": "OTHER", "title": "Première borne d'arcade"},
            {"year": 1987, "kind": "IPO", "title": "Introduction en bourse"},
        ],
        "external_links": [
            {"kind": "WIKIPEDIA", "url": "https://en.wikipedia.org/wiki/Capcom"},
            {"kind": "OFFICIAL", "url": "https://www.capcom.com/"},
        ],
    },
    {
        "slug": "square-enix",
        "country_code": "JP",
        "founded_year": 2003,
        "status": "ACTIVE",
        "description": (
            "Éditeur japonais né de la fusion entre Square (Final Fantasy) "
            "et Enix (Dragon Quest) en 2003."
        ),
        "events": [
            {"year": 2003, "kind": "MERGED", "title": "Fusion Square + Enix"},
            {"year": 2009, "kind": "ACQUIRED", "title": "Rachat d'Eidos Interactive"},
        ],
        "external_links": [
            {"kind": "WIKIPEDIA", "url": "https://en.wikipedia.org/wiki/Square_Enix"},
            {"kind": "OFFICIAL", "url": "https://www.square-enix.com/"},
        ],
    },
    {
        "slug": "nintendo",
        "country_code": "JP",
        "founded_year": 1889,
        "status": "ACTIVE",
        "description": "Constructeur et éditeur japonais centenaire — Mario, Zelda, Pokémon, Switch.",
        "events": [
            {"year": 1889, "kind": "FOUNDED", "title": "Fondation à Kyoto (cartes Hanafuda)"},
            {"year": 1977, "kind": "OTHER", "title": "Premier jeu vidéo — Color TV-Game 6"},
            {"year": 1983, "kind": "OTHER", "title": "Sortie de la Famicom / NES"},
        ],
        "external_links": [
            {"kind": "WIKIPEDIA", "url": "https://en.wikipedia.org/wiki/Nintendo"},
            {"kind": "OFFICIAL", "url": "https://www.nintendo.com/"},
        ],
    },
    {
        "slug": "nintendo-epd",
        "country_code": "JP",
        "founded_year": 2015,
        "status": "ACTIVE",
        "parent_slug": "nintendo",
        "parent_relation": "DIVISION_OF",
        "description": "Division développement de Nintendo, fusion d'EAD et SPD en 2015.",
        "events": [
            {
                "year": 2015,
                "kind": "RESTRUCTURED",
                "title": "Création par fusion d'EAD et SPD",
                "related_slug": "nintendo",
            },
        ],
    },
    {
        "slug": "sega",
        "country_code": "JP",
        "founded_year": 1960,
        "status": "ACTIVE",
        "description": "Éditeur historique japonais — Sonic, Yakuza, Persona (via Atlus), Football Manager (via SI Games).",
        "events": [
            {"year": 1960, "kind": "FOUNDED", "title": "Fondation à Tokyo"},
            {
                "year": 2001,
                "kind": "RESTRUCTURED",
                "title": "Sortie du hardware (Dreamcast), devient éditeur pur",
            },
        ],
        "external_links": [
            {"kind": "WIKIPEDIA", "url": "https://en.wikipedia.org/wiki/Sega"},
            {"kind": "OFFICIAL", "url": "https://www.sega.com/"},
        ],
    },
    {
        "slug": "game-freak",
        "country_code": "JP",
        "founded_year": 1989,
        "status": "ACTIVE",
        "description": "Studio japonais derrière la franchise Pokémon depuis 1996.",
        "events": [
            {"year": 1989, "kind": "FOUNDED", "title": "Fondation par Satoshi Tajiri"},
            {"year": 1996, "kind": "OTHER", "title": "Sortie de Pokémon Rouge & Vert"},
        ],
    },
    # ---- USA ----
    {
        "slug": "naughty-dog",
        "country_code": "US",
        "founded_year": 1984,
        "status": "ACQUIRED",
        "parent_slug": "sony-interactive-entertainment",
        "parent_relation": "SUBSIDIARY_OF",
        "description": (
            "Studio américain culte — Crash Bandicoot, Jak & Daxter, Uncharted, The Last of Us."
        ),
        "events": [
            {"year": 1984, "kind": "FOUNDED", "title": "Fondation — JAM Software"},
            {"year": 1989, "kind": "RENAMED", "title": "Renommé Naughty Dog"},
            {
                "year": 2001,
                "kind": "ACQUIRED",
                "title": "Acquisition par Sony Computer Entertainment",
                "related_slug": "sony-interactive-entertainment",
            },
        ],
        "external_links": [
            {"kind": "WIKIPEDIA", "url": "https://en.wikipedia.org/wiki/Naughty_Dog"},
            {"kind": "OFFICIAL", "url": "https://www.naughtydog.com/"},
            {"kind": "TWITTER", "url": "https://x.com/Naughty_Dog"},
        ],
    },
    {
        "slug": "insomniac-games",
        "country_code": "US",
        "founded_year": 1994,
        "status": "ACQUIRED",
        "parent_slug": "sony-interactive-entertainment",
        "parent_relation": "SUBSIDIARY_OF",
        "description": "Studio américain — Spyro, Ratchet & Clank, Sunset Overdrive, Marvel's Spider-Man.",
        "events": [
            {"year": 1994, "kind": "FOUNDED", "title": "Fondation par Ted Price"},
            {
                "year": 1994,
                "kind": "LOGO_CHANGED",
                "title": "Logo créé (démo seed)",
                "description": "Identité visuelle initiale du studio.",
            },
            {
                "year": 2014,
                "kind": "LOGO_CHANGED",
                "title": "Refonte du logo (démo seed)",
                "description": "Modernisation de l'identité visuelle.",
            },
            {
                "year": 2019,
                "kind": "ACQUIRED",
                "title": "Acquisition par Sony Interactive Entertainment",
                "related_slug": "sony-interactive-entertainment",
            },
        ],
        # Démo seed : entrées text-only (pas d'images réelles), juste pour
        # valider le rendu du composant StudioLogoEvolution. L'admin
        # uploadera les vrais fichiers via /admin/catalogs/companylogohistory/.
        "logo_history": [
            {
                "valid_from_year": 1994,
                "valid_to_year": 2014,
                "comment": "Démo seed sans image",
            },
            {
                "valid_from_year": 2014,
                "valid_to_year": 2024,
                "comment": "Démo seed sans image",
            },
        ],
        "external_links": [
            {"kind": "WIKIPEDIA", "url": "https://en.wikipedia.org/wiki/Insomniac_Games"},
            {"kind": "OFFICIAL", "url": "https://insomniac.games/"},
        ],
    },
    {
        "slug": "rockstar-games",
        "country_code": "US",
        "founded_year": 1998,
        "status": "ACTIVE",
        "parent_slug": "take-two-interactive",
        "parent_relation": "SUBSIDIARY_OF",
        "description": "Studio américain — Grand Theft Auto, Red Dead Redemption, Max Payne, Bully.",
        "events": [
            {"year": 1998, "kind": "FOUNDED", "title": "Fondation par Sam et Dan Houser"},
        ],
        "external_links": [
            {"kind": "WIKIPEDIA", "url": "https://en.wikipedia.org/wiki/Rockstar_Games"},
            {"kind": "OFFICIAL", "url": "https://www.rockstargames.com/"},
        ],
    },
    {
        "slug": "valve",
        "country_code": "US",
        "founded_year": 1996,
        "status": "ACTIVE",
        "description": "Studio et plateforme de distribution (Steam) — Half-Life, Portal, Team Fortress, Dota 2, Counter-Strike.",
        "events": [
            {
                "year": 1996,
                "kind": "FOUNDED",
                "title": "Fondation par Gabe Newell et Mike Harrington",
            },
            {"year": 1998, "kind": "OTHER", "title": "Sortie de Half-Life"},
            {"year": 2003, "kind": "OTHER", "title": "Lancement de Steam"},
        ],
        "external_links": [
            {"kind": "WIKIPEDIA", "url": "https://en.wikipedia.org/wiki/Valve_Corporation"},
            {"kind": "OFFICIAL", "url": "https://www.valvesoftware.com/"},
        ],
    },
    {
        "slug": "bethesda-game-studios",
        "country_code": "US",
        "founded_year": 2001,
        "status": "ACQUIRED",
        "parent_slug": "xbox-game-studios",
        "parent_relation": "SUBSIDIARY_OF",
        "description": "Studio américain — The Elder Scrolls (Skyrim, Oblivion), Fallout 3/4/76, Starfield.",
        "events": [
            {
                "year": 2001,
                "kind": "FOUNDED",
                "title": "Création comme studio interne de Bethesda Softworks",
            },
            {
                "year": 2021,
                "kind": "ACQUIRED",
                "title": "Acquisition par Microsoft (via ZeniMax Media)",
                "related_slug": "microsoft",
            },
        ],
        "external_links": [
            {"kind": "WIKIPEDIA", "url": "https://en.wikipedia.org/wiki/Bethesda_Game_Studios"},
        ],
    },
    {
        "slug": "supergiant-games",
        "country_code": "US",
        "founded_year": 2009,
        "status": "ACTIVE",
        "description": "Studio indé américain — Bastion, Transistor, Pyre, Hades, Hades II.",
        "events": [
            {
                "year": 2009,
                "kind": "FOUNDED",
                "title": "Fondation par d'anciens de Command & Conquer 3",
            },
            {"year": 2011, "kind": "OTHER", "title": "Sortie de Bastion"},
            {"year": 2020, "kind": "OTHER", "title": "Sortie de Hades"},
        ],
        "external_links": [
            {"kind": "WIKIPEDIA", "url": "https://en.wikipedia.org/wiki/Supergiant_Games"},
            {"kind": "OFFICIAL", "url": "https://www.supergiantgames.com/"},
        ],
    },
    # ---- Pologne ----
    {
        "slug": "cd-projekt-red",
        "country_code": "PL",
        "founded_year": 2002,
        "status": "ACTIVE",
        "parent_slug": "cd-projekt",
        "parent_relation": "DIVISION_OF",
        "description": "Studio polonais — The Witcher trilogy, Cyberpunk 2077.",
        "events": [
            {
                "year": 2002,
                "kind": "FOUNDED",
                "title": "Création comme studio interne de CD Projekt",
            },
            {"year": 2007, "kind": "OTHER", "title": "Sortie de The Witcher"},
            {"year": 2015, "kind": "OTHER", "title": "Sortie de The Witcher 3 — Wild Hunt"},
            {"year": 2020, "kind": "OTHER", "title": "Sortie de Cyberpunk 2077"},
        ],
        "external_links": [
            {"kind": "WIKIPEDIA", "url": "https://en.wikipedia.org/wiki/CD_Projekt_Red"},
            {"kind": "OFFICIAL", "url": "https://en.cdprojektred.com/"},
        ],
    },
    # ---- Belgique ----
    {
        "slug": "larian-studios",
        "country_code": "BE",
        "founded_year": 1996,
        "status": "ACTIVE",
        "description": "Studio belge — Divinity: Original Sin 1 & 2, Baldur's Gate 3.",
        "events": [
            {"year": 1996, "kind": "FOUNDED", "title": "Fondation par Swen Vincke à Gand"},
            {"year": 2014, "kind": "OTHER", "title": "Sortie de Divinity: Original Sin"},
            {"year": 2023, "kind": "OTHER", "title": "Sortie de Baldur's Gate 3"},
        ],
        "external_links": [
            {"kind": "WIKIPEDIA", "url": "https://en.wikipedia.org/wiki/Larian_Studios"},
            {"kind": "OFFICIAL", "url": "https://larian.com/"},
        ],
    },
    # ---- Parents (présents dans COMPANIES_DATA) ----
    {
        "slug": "sony-interactive-entertainment",
        "country_code": "US",
        "founded_year": 1993,
        "status": "ACTIVE",
        "description": "Filiale de Sony dédiée au jeu vidéo — PlayStation Studios, PSN, hardware PlayStation.",
        "external_links": [
            {
                "kind": "WIKIPEDIA",
                "url": "https://en.wikipedia.org/wiki/Sony_Interactive_Entertainment",
            },
        ],
    },
    {
        "slug": "microsoft",
        "country_code": "US",
        "founded_year": 1975,
        "status": "ACTIVE",
        "description": "Multinationale américaine — Windows, Xbox, Azure. Propriétaire d'Xbox Game Studios et Activision Blizzard.",
        "external_links": [
            {"kind": "WIKIPEDIA", "url": "https://en.wikipedia.org/wiki/Microsoft"},
            {"kind": "OFFICIAL", "url": "https://www.microsoft.com/"},
        ],
    },
    {
        "slug": "xbox-game-studios",
        "country_code": "US",
        "founded_year": 2000,
        "status": "ACTIVE",
        "parent_slug": "microsoft",
        "parent_relation": "DIVISION_OF",
        "description": "Division gaming de Microsoft — Halo, Forza, Age of Empires, et acquisitions Bethesda + Activision Blizzard.",
        "events": [
            {"year": 2000, "kind": "FOUNDED", "title": "Création comme Microsoft Game Studios"},
            {"year": 2019, "kind": "RENAMED", "title": "Renommé Xbox Game Studios"},
        ],
        # Démo de l'historique des noms + redirect 302 : un visiteur qui
        # arrive sur l'ancien slug est automatiquement redirigé vers le
        # slug courant (cf. CompanyViewSet.get_object).
        "name_history": [
            {
                "name": "Microsoft Game Studios",
                "slug": "microsoft-game-studios",
                "valid_from_year": 2000,
                "valid_to_year": 2019,
            },
        ],
    },
    {
        "slug": "take-two-interactive",
        "country_code": "US",
        "founded_year": 1993,
        "status": "ACTIVE",
        "description": "Éditeur américain — propriétaire de Rockstar Games et 2K.",
        "external_links": [
            {"kind": "WIKIPEDIA", "url": "https://en.wikipedia.org/wiki/Take-Two_Interactive"},
        ],
    },
    {
        "slug": "cd-projekt",
        "country_code": "PL",
        "founded_year": 1994,
        "status": "ACTIVE",
        "description": "Société-mère polonaise — comprend CD Projekt Red (jeux) et GOG.com (distribution).",
        "external_links": [
            {"kind": "WIKIPEDIA", "url": "https://en.wikipedia.org/wiki/CD_Projekt"},
        ],
    },
]
