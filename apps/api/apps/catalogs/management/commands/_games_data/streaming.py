"""Données de seed pour Creator / Playlist / Video.

12 creators YouTube fictifs + templates de noms de playlists et titres de
vidéos. Les `youtube_id` et durées sont générés déterministiquement par
`seed_catalog` via un `random.Random(seed=game.slug)`, donc le seed est
reproductible (re-runs idempotents)."""

# ---------------------------------------------------------------------------
# Creators YouTube fictifs. Le `handle` sert à fabriquer le channel_url et
# l'avatar via i.pravatar.cc (placeholder déterministe).
# ---------------------------------------------------------------------------
CREATORS_DATA: list[dict] = [
    {"slug": "pixel-pulse", "name": "Pixel Pulse", "handle": "pixelpulse"},
    {"slug": "neon-quest", "name": "Neon Quest", "handle": "neonquest"},
    {"slug": "boss-fight-bytes", "name": "Boss Fight Bytes", "handle": "bossfightbytes"},
    {"slug": "controller-cult", "name": "Controller Cult", "handle": "controllercult"},
    {"slug": "lore-laboratory", "name": "Lore Laboratory", "handle": "lorelab"},
    {"slug": "speedrun-society", "name": "SpeedRun Society", "handle": "speedrunsociety"},
    {"slug": "achievement-archive", "name": "Achievement Archive", "handle": "achievementarchive"},
    {"slug": "indie-insiders", "name": "Indie Insiders", "handle": "indieinsiders"},
    {"slug": "boss-rush-bay", "name": "Boss Rush Bay", "handle": "bossrushbay"},
    {"slug": "campfire-cast", "name": "Campfire Cast", "handle": "campfirecast"},
    {"slug": "side-quest-radio", "name": "Side Quest Radio", "handle": "sidequestradio"},
    {"slug": "loot-vault", "name": "Loot Vault", "handle": "lootvault"},
]

# Templates de noms de playlists. `{name}` reçoit le nom du jeu.
PLAYLIST_NAME_TEMPLATES: list[str] = [
    "{name} — Let's Play",
    "{name} — Walkthrough complète",
    "{name} — 100% Achievements",
    "{name} — Speedrun & glitches",
    "Best of {name}",
    "{name} — Tips & Tricks",
    "{name} — Boss guide",
    "{name} — NG+ Hardcore",
    "{name} — Lore & analyse",
    "{name} — Découverte",
]

# Templates de titres de vidéos. `{n}` reçoit le numéro d'épisode (1-indexé).
VIDEO_TITLE_TEMPLATES: list[str] = [
    "Épisode {n} — Premier contact",
    "Épisode {n} — Le boss du chapitre",
    "Épisode {n} — Side quests",
    "Épisode {n} — Build optimal",
    "Épisode {n} — Tournant",
    "Épisode {n} — Speedrun PB",
    "Épisode {n} — New game+",
    "Épisode {n} — Détonation",
    "Épisode {n} — Lore drop",
    "Épisode {n} — Final ?",
]
