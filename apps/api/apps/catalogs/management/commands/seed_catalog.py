"""Seed le catalogue : genres, companies, platforms, age ratings, content
descriptors, franchises et ~175 jeux réels avec leurs metadata enrichies.

Idempotent (get_or_create sur slug / unique_together) : peut être rejouée sans
créer de doublons. Source unique des données du catalogue de démo.

Ordre d'exécution :
  1. Genres
  2. Companies (référence)
  3. Platforms (référence, avec FK manufacturer)
  4. AgeRatings (référence : PEGI/ESRB/USK/CERO codes)
  5. ContentDescriptors (référence)
  6. Franchises (déduit des jeux)
  7. Games (en deux passes : création puis résolution de parent_game)
  8. Pour chaque jeu : GameCompany / GameRelease / GameAgeRating
  9. Streaming : creators YouTube fictifs + 1-5 playlists × 3-15 vidéos sur
     80% des jeux (déterministe sur le slug du jeu pour idempotence).
"""

import base64
import hashlib
import random
from datetime import date

from catalogs.models import (
    AgeRating,
    Company,
    CompanyEvent,
    CompanyExternalLink,
    CompanyLogoHistory,
    CompanyNameHistory,
    ContentDescriptor,
    Country,
    Franchise,
    Game,
    GameAgeRating,
    GameAlternativeName,
    GameCompany,
    GameExternalLink,
    GameRelease,
    Genre,
    Platform,
    RatingOrganization,
    RegionGroup,
    Tag,
)
from catalogs.signals import suspend_catalog_cache_invalidation
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils.text import slugify
from streaming.models import Creator, Playlist, Video

from ._games_data import (
    AGE_RATINGS_DATA,
    ALTERNATIVE_NAMES_DATA,
    COMPANIES_DATA,
    CONTENT_DESCRIPTORS_DATA,
    CREATORS_DATA,
    EXTERNAL_LINKS_OVERRIDES,
    GAMES,
    GENRE_NAMES,
    PLATFORMS_DATA,
    PLAYLIST_NAME_TEMPLATES,
    STUDIOS_FLAGSHIP_DATA,
    TAG_NAMES,
    VIDEO_TITLE_TEMPLATES,
)

# Fraction des jeux qui reçoivent au moins une playlist.
_STREAMING_GAMES_RATIO = 0.8
# Fourchette du nombre de playlists par jeu (parmi les 80%).
_PLAYLISTS_PER_GAME = (1, 5)
# Fourchette du nombre de vidéos par playlist.
_VIDEOS_PER_PLAYLIST = (3, 15)
# Fourchette de la durée d'une vidéo en secondes (10 min – 1 h).
_VIDEO_DURATION_RANGE = (600, 3600)
# RNG pour la sélection des 80% — graine constante pour idempotence.
_STREAMING_GLOBAL_SEED = 42

# Mapping pegi/esrb/usk/cero → (organization, code) pour résoudre les ratings.
_RATING_KEY_TO_ORG = {"pegi": "PEGI", "esrb": "ESRB", "usk": "USK", "cero": "CERO"}


# Familles de franchises pour la dérivation des tags. Centralisées ici plutôt
# que dispersées dans _derive_tags_for_game().
_PIXEL_ART_FRANCHISES = {
    "Stardew Valley",
    "Undertale",
    "Celeste",
    "Hades",
    "Dead Cells",
    "Cuphead",
    "Hollow Knight",
    "Terraria",
    "Sonic Mania",
}
_CINEMATIC_FRANCHISES = {
    "Uncharted",
    "The Last of Us",
    "God of War",
    "Red Dead Redemption",
    "Spider-Man",
    "Death Stranding",
    "Horizon",
    "Metal Gear",
    "BioShock",
    "The Witcher",
    "Mass Effect",
}
_COOP_FRANCHISES = {
    "Diablo",
    "Path of Exile",
    "Borderlands",
    "Monster Hunter",
    "Phasmophobia",
    "Risk of Rain",
    "Cult of the Lamb",
}
_FAMILY_FRANCHISES = {
    "Super Mario",
    "Mario Kart",
    "Animal Crossing",
    "Pokémon",
    "Crash Bandicoot",
    "Rayman",
    "Sonic the Hedgehog",
    "Astro Bot",
    "Super Smash Bros.",
}
_DARK_FRANCHISES = {
    "Dark Souls",
    "Bloodborne",
    "Sekiro",
    "Elden Ring",
    "Resident Evil",
    "Silent Hill",
    "Dead Space",
    "Alien",
    "BioShock",
    "DOOM",
}
_CULT_CLASSIC_FRANCHISES = {
    "Half-Life",
    "Metal Gear",
    "BioShock",
    "Counter-Strike",
    "Doom",
}
_FREE_TO_PLAY_FRANCHISES = {
    "Fortnite",
    "Valorant",
    "League of Legends",
    "Apex Legends",
    "Genshin Impact",
    "Path of Exile",
}
_ESPORT_FRANCHISES = {
    "Counter-Strike",
    "Valorant",
    "League of Legends",
    "Apex Legends",
    "Overwatch",
    "Rocket League",
    "Tekken",
    "Street Fighter",
    "Mortal Kombat",
    "EA Sports FC",
    "FIFA",
}
_COUCH_COOP_FRANCHISES = {
    "Super Smash Bros.",
    "Mario Kart",
    "Rocket League",
    "Cuphead",
    "Overcooked",
}


def _derive_tags_for_game(game: dict) -> list[str]:
    """Dérive un set de tags transversaux à partir des genres + franchise + year.

    Couvre 175 jeux sans avoir à éditer chaque entrée. Garantit 3 ≤ tags ≤ 10
    pour chaque jeu. Si le jeu a un champ `tags` explicite (override), on
    l'utilise tel quel.
    """
    if game.get("tags") is not None:
        return list(game["tags"])

    derived: set[str] = set()
    genres = set(game.get("genres", []))
    franchise = game.get("franchise", "")
    year = game.get("year")
    platforms_count = len(_collect_release_platforms(game))

    # --- Mode de jeu (toujours 1 d'entre eux) ---
    is_multi = (
        bool(genres & {"MMO", "Battle Royale", "Hero Shooter", "Fighting"})
        or franchise in _ESPORT_FRANCHISES
    )
    if is_multi:
        derived.add("Multijoueur")
    else:
        derived.add("Solo")

    if "MMO" in genres or franchise in _COOP_FRANCHISES:
        derived.add("Coop")

    if franchise in _ESPORT_FRANCHISES:
        derived.add("Compétitif")
        derived.add("Esport")

    if franchise in _COUCH_COOP_FRANCHISES:
        derived.add("Couch coop")

    # --- Difficulté & ambiance ---
    if "Souls-like" in genres:
        derived.add("Difficile")
        derived.add("Lore profond")
    if "Horror" in genres:
        derived.add("Ambiance")
    if franchise in _DARK_FRANCHISES:
        derived.add("Sombre")

    # --- Histoire / narration ---
    if genres & {"RPG", "Adventure", "Visual Novel", "Action-Adventure"}:
        derived.add("Histoire")
    if franchise in {
        "Mass Effect",
        "Dragon Age",
        "The Witcher",
        "Cyberpunk",
        "Fallout",
        "Baldur's Gate",
        "Detroit",
    }:
        derived.add("Choix moraux")
    if franchise in _CINEMATIC_FRANCHISES:
        derived.add("Cinématique")

    # --- Type de gameplay (couvre les jeux non-narratifs) ---
    if genres & {"Action", "FPS", "Hack and Slash", "Souls-like", "Fighting"}:
        derived.add("Action")
    if genres & {"Adventure", "Action-Adventure"}:
        derived.add("Aventure")
    if genres & {"Strategy", "Puzzle", "Tactical", "Card Game"}:
        derived.add("Réflexion")
    if genres & {"Open World", "Sandbox", "Survival", "Metroidvania"}:
        derived.add("Exploration")
    if genres & {"Sports", "Racing"}:
        derived.add("Sport")

    # --- Production / esthétique ---
    if "Roguelike" in genres:
        derived.add("Roguelite")
    if franchise in _PIXEL_ART_FRANCHISES:
        derived.add("Pixel art")
    if "Indie" in genres:
        derived.add("Stylé")
    if franchise in _FREE_TO_PLAY_FRANCHISES:
        derived.add("Free to Play")
    if franchise in _CULT_CLASSIC_FRANCHISES:
        derived.add("Cult classic")
    if franchise in _FAMILY_FRANCHISES:
        derived.add("Famille")

    # --- Méta ---
    if game.get("name", "").lower().endswith("alyx"):
        derived.add("VR")
    if franchise in {"Celeste", "Super Mario", "Sonic the Hedgehog"} or franchise.startswith(
        "Hollow"
    ):
        derived.add("Speedrun")
    if franchise in {"The Elder Scrolls", "Fallout", "Minecraft"}:
        derived.add("Mods")

    # --- Époque ---
    if year is not None:
        if year >= 2020:
            derived.add("Récent")
        elif year < 2005:
            derived.add("Classique")

    # --- Distribution ---
    if platforms_count >= 3:
        derived.add("Multiplateforme")

    # --- Floor à 3 tags : ajout de fillers cohérents si le jeu est trop austère ---
    fillers = ["Multiplateforme", "Récent", "Classique", "Aventure", "Action"]
    for fb in fillers:
        if len(derived) >= 3:
            break
        # On n'ajoute pas n'importe quoi : Récent seulement si year >= 2010
        if fb == "Récent" and (year is None or year < 2010):
            continue
        if fb == "Classique" and (year is None or year >= 2010):
            continue
        derived.add(fb)

    # --- Cap à 10 tags : priorise les plus spécifiques (= moins courants) ---
    if len(derived) > 10:
        # Ordre de priorité : on garde d'abord les tags les plus distinctifs.
        priority = [
            # Très spécifiques
            "VR",
            "Free to Play",
            "Esport",
            "Speedrun",
            "Mods",
            "Cult classic",
            "Pixel art",
            "Roguelite",
            "Choix moraux",
            "Difficile",
            "Lore profond",
            "Sombre",
            "Cinématique",
            "Couch coop",
            # Moyennement spécifiques
            "Compétitif",
            "Coop",
            "Ambiance",
            "Stylé",
            "Sport",
            "Famille",
            "Histoire",
            "Aventure",
            "Exploration",
            "Réflexion",
            "Action",
            # Génériques (en dernier)
            "Multijoueur",
            "Solo",
            "Récent",
            "Classique",
            "Multiplateforme",
        ]
        kept = []
        for tag in priority:
            if tag in derived:
                kept.append(tag)
            if len(kept) == 10:
                break
        derived = set(kept)

    return sorted(derived)


def _collect_release_platforms(game: dict) -> set[str]:
    """Réunit les slugs de plateformes d'un jeu (compatible legacy + releases)."""
    if game.get("releases"):
        return {r["platform"] for r in game["releases"] if r.get("platform")}
    return set(game.get("platforms", []))


def _fake_youtube_id(game_slug: str, playlist_name: str, idx: int) -> str:
    """Génère un youtube_id fictif de 11 caractères, déterministe sur l'entrée.

    Utilise un sha256 tronqué + base64 url-safe → caractères dans [A-Za-z0-9_-],
    format identique au vrai schéma YouTube. Reproductible : re-runs du seed
    produisent les mêmes IDs (=> get_or_create idempotent côté Video)."""
    digest = hashlib.sha256(f"{game_slug}:{playlist_name}:{idx}".encode()).digest()
    return base64.urlsafe_b64encode(digest).decode().rstrip("=")[:11]


class Command(BaseCommand):
    help = "Seed le catalogue avec ~175 jeux, leurs companies, platforms, ratings, etc."

    def add_arguments(self, parser):
        parser.add_argument(
            "--clear",
            action="store_true",
            help=(
                "Supprime tous les jeux et franchises existants avant le seed. "
                "Les genres, companies, platforms et ratings ne sont jamais supprimés."
            ),
        )

    def _seed_external_links(self, games_by_slug: dict) -> int:
        """Crée les `GameExternalLink` pour chaque jeu.

        Stratégie :
        - **Wikipedia FR** : URL générée depuis le `name` (espaces → '_',
          encodage URL). Peut 404 si l'article n'existe pas avec ce titre
          exact mais c'est OK pour du seed démo.
        - **IGDB** : URL générée depuis le `slug` Django, qui est très proche
          du slug IGDB pour la majorité des jeux populaires.
        - **Overrides manuels** (Steam, GOG, OFFICIAL...) : récupérés depuis
          `EXTERNAL_LINKS_OVERRIDES` (dict slug → list[{kind, url}]) pour
          les jeux dont on connaît les vraies URLs.

        Idempotent via `get_or_create` sur `(game, kind)` (unique constraint
        au niveau modèle). Retourne le nombre de liens créés (nouveaux)."""
        from urllib.parse import quote

        n_created = 0
        for slug, game in games_by_slug.items():
            # 1. Wikipedia FR auto. Wikipedia accepte les espaces sous forme
            # d'underscore et la plupart des chars spéciaux non-encodés —
            # mais on encode quand même via quote(safe="_:-,()") pour les
            # accents/non-ASCII (Pokémon, Wiedźmin, etc.).
            wiki_title = game.name.replace(" ", "_")
            wiki_url = f"https://fr.wikipedia.org/wiki/{quote(wiki_title, safe='_:-,()')}"
            _, was_created = GameExternalLink.objects.get_or_create(
                game=game,
                kind=GameExternalLink.Kind.WIKIPEDIA,
                defaults={"url": wiki_url},
            )
            if was_created:
                n_created += 1

            # 2. IGDB auto depuis le slug (les slugs IGDB sont alignés sur
            # les nôtres pour la grande majorité des jeux populaires).
            igdb_url = f"https://www.igdb.com/games/{slug}"
            _, was_created = GameExternalLink.objects.get_or_create(
                game=game,
                kind=GameExternalLink.Kind.IGDB,
                defaults={"url": igdb_url},
            )
            if was_created:
                n_created += 1

            # 3. Overrides manuels (Steam, GOG, OFFICIAL...) si dans le dict.
            for override in EXTERNAL_LINKS_OVERRIDES.get(slug, []):
                _, was_created = GameExternalLink.objects.get_or_create(
                    game=game,
                    kind=override["kind"],
                    defaults={"url": override["url"]},
                )
                if was_created:
                    n_created += 1

        return n_created

    def _seed_streaming(self, games_by_slug: dict) -> tuple[int, int, int]:
        """Crée les creators YouTube fictifs + 1-5 playlists pour 80% des jeux.

        Idempotent : `get_or_create` sur slug / (creator, game, name) /
        (playlist, youtube_id). Les youtube_id sont déterministes sur
        (game.slug, playlist.name, idx) via `_fake_youtube_id`, donc re-runs
        produisent les mêmes données.

        Retourne (n_creators, n_playlists, n_videos) — comptes des nouveaux."""
        # 1. Creators
        creators: list[Creator] = []
        n_creators = 0
        for entry in CREATORS_DATA:
            creator, was_created = Creator.objects.get_or_create(
                slug=entry["slug"],
                defaults={
                    "name": entry["name"],
                    "channel_url": f"https://youtube.com/@{entry['handle']}",
                    "avatar_url": f"https://i.pravatar.cc/300?u={entry['slug']}",
                },
            )
            creators.append(creator)
            if was_created:
                n_creators += 1

        # 2. Sélection des 80% de jeux qui auront des playlists, déterministe.
        all_games = sorted(games_by_slug.values(), key=lambda g: g.slug)
        n_with_playlists = round(len(all_games) * _STREAMING_GAMES_RATIO)
        global_rng = random.Random(_STREAMING_GLOBAL_SEED)
        games_with_playlists = global_rng.sample(all_games, n_with_playlists)

        # 3. Pour chaque jeu sélectionné : 1-5 playlists × 3-15 vidéos.
        n_playlists = 0
        n_videos = 0
        for game in games_with_playlists:
            # RNG par jeu → reproductible et indépendant du global.
            rng = random.Random(game.slug)
            playlist_count = rng.randint(*_PLAYLISTS_PER_GAME)
            chosen_creators = rng.sample(creators, k=min(playlist_count, len(creators)))
            templates = rng.sample(PLAYLIST_NAME_TEMPLATES, k=playlist_count)

            for i in range(playlist_count):
                creator = chosen_creators[i]
                name = templates[i].format(name=game.name)
                playlist, was_created = Playlist.objects.get_or_create(
                    creator=creator,
                    game=game,
                    name=name,
                )
                if was_created:
                    n_playlists += 1

                video_count = rng.randint(*_VIDEOS_PER_PLAYLIST)
                title_pool = VIDEO_TITLE_TEMPLATES * (
                    (video_count // len(VIDEO_TITLE_TEMPLATES)) + 1
                )
                rng.shuffle(title_pool)
                for v_idx in range(video_count):
                    youtube_id = _fake_youtube_id(game.slug, name, v_idx)
                    title = title_pool[v_idx].format(n=v_idx + 1)
                    duration = rng.randint(*_VIDEO_DURATION_RANGE)
                    _, video_created = Video.objects.get_or_create(
                        playlist=playlist,
                        youtube_id=youtube_id,
                        defaults={
                            "title": title,
                            "subtitle": "",
                            "duration_seconds": duration,
                            "order": v_idx,
                            "thumbnail_url": (f"https://i.ytimg.com/vi/{youtube_id}/hqdefault.jpg"),
                        },
                    )
                    if video_created:
                        n_videos += 1

        return n_creators, n_playlists, n_videos

    @staticmethod
    def _collect_release_specs(entry: dict) -> list[dict]:
        """Normalise les deux formats supportés en une liste de specs.

        - Format legacy `platforms: [slug, ...]` → 1 release worldwide par plateforme.
        - Format avancé `releases: [{platform, edition?, countries?, ...}]` → tel quel.
        Si les deux sont présents, `releases` a priorité (legacy ignoré).
        """
        if entry.get("releases"):
            return list(entry["releases"])
        return [
            {"platform": platform_slug, "is_worldwide": True}
            for platform_slug in entry.get("platforms", [])
        ]

    # Suspension AUTOUR de la transaction : sans elle, chaque save() des ~313
    # jeux (+ companies, releases…) bumperait les versions de cache ETag +
    # sitemap (2 hits Redis par écriture). Une seule invalidation, après commit.
    @suspend_catalog_cache_invalidation()
    @transaction.atomic
    def handle(self, *args, clear: bool = False, **kwargs) -> None:
        if clear:
            n_games = Game.objects.count()
            n_franchises = Franchise.objects.count()
            Game.objects.all().delete()
            Franchise.objects.all().delete()
            self.stdout.write(
                self.style.WARNING(f"✗ {n_games} jeux et {n_franchises} franchises supprimés.")
            )

        # 1. Genres
        genres_by_name: dict[str, Genre] = {}
        for name in GENRE_NAMES:
            genre, _ = Genre.objects.get_or_create(
                slug=slugify(name),
                defaults={"name": name},
            )
            genres_by_name[name] = genre
        self.stdout.write(f"→ {len(genres_by_name)} genres en place")

        # 1bis. Tags (taxonomie transversale aux genres)
        tags_by_name: dict[str, Tag] = {}
        for name in TAG_NAMES:
            tag, _ = Tag.objects.get_or_create(
                slug=slugify(name),
                defaults={"name": name},
            )
            tags_by_name[name] = tag
        self.stdout.write(f"→ {len(tags_by_name)} tags en place")

        # 2. Companies
        companies_by_slug: dict[str, Company] = {}
        for entry in COMPANIES_DATA:
            company, _ = Company.objects.get_or_create(
                slug=entry["slug"],
                defaults={"name": entry["name"], "description": entry.get("description", "")},
            )
            companies_by_slug[entry["slug"]] = company
        self.stdout.write(f"→ {len(companies_by_slug)} companies en place")

        # 2bis. Enrichissement des studios flagships : country, dates, status,
        # parent, timeline d'events, liens externes. S'applique uniquement sur
        # les ~20 entrées listées dans STUDIOS_FLAGSHIP_DATA — les autres
        # gardent leurs valeurs par défaut (status=ACTIVE, autres null).
        countries_by_code: dict[str, Country] = {c.code: c for c in Country.objects.all()}
        flagships_enriched = 0
        events_created = 0
        links_created = 0
        names_created = 0
        logos_created = 0
        # Pass 1 : champs scalaires (sans parent — il faut que toutes les
        # Companies soient à jour avant de poser les FK parent).
        for entry in STUDIOS_FLAGSHIP_DATA:
            company = companies_by_slug.get(entry["slug"])
            if company is None:
                continue
            country = countries_by_code.get(entry.get("country_code", ""))
            company.country = country
            if "founded_year" in entry:
                company.founded_year = entry["founded_year"]
            if "closed_year" in entry:
                company.closed_year = entry["closed_year"]
            if "status" in entry:
                company.status = entry["status"]
            if "description" in entry and not company.description:
                # Ne pas écraser une description déjà éditée à la main.
                company.description = entry["description"]
            company.save()
            flagships_enriched += 1

        # Pass 2 : parents (FK self) — après pass 1 pour pouvoir résoudre les
        # slugs des parents qui pourraient être des flagships eux-mêmes.
        for entry in STUDIOS_FLAGSHIP_DATA:
            parent_slug = entry.get("parent_slug")
            if not parent_slug:
                continue
            company = companies_by_slug.get(entry["slug"])
            parent = companies_by_slug.get(parent_slug)
            if company is None or parent is None:
                continue
            company.parent = parent
            company.parent_relation = entry.get("parent_relation", "")
            company.save()

        # Pass 3 : events et external_links (idempotent via update_or_create
        # sur (company, title, year) / (company, kind) respectivement).
        for entry in STUDIOS_FLAGSHIP_DATA:
            company = companies_by_slug.get(entry["slug"])
            if company is None:
                continue
            for event_data in entry.get("events", []):
                related = companies_by_slug.get(event_data.get("related_slug", ""))
                _, created = CompanyEvent.objects.update_or_create(
                    company=company,
                    year=event_data["year"],
                    title=event_data["title"],
                    defaults={
                        "kind": event_data["kind"],
                        "description": event_data.get("description", ""),
                        "related_company": related,
                    },
                )
                if created:
                    events_created += 1
            for link_data in entry.get("external_links", []):
                _, created = CompanyExternalLink.objects.update_or_create(
                    company=company,
                    kind=link_data["kind"],
                    defaults={"url": link_data["url"]},
                )
                if created:
                    links_created += 1
            for name_data in entry.get("name_history", []):
                # Idempotent via le slug (qui est unique global).
                _, created = CompanyNameHistory.objects.update_or_create(
                    slug=name_data["slug"],
                    defaults={
                        "company": company,
                        "name": name_data["name"],
                        "valid_from_year": name_data.get("valid_from_year"),
                        "valid_to_year": name_data.get("valid_to_year"),
                        "comment": name_data.get("comment", ""),
                    },
                )
                if created:
                    names_created += 1
            for logo_data in entry.get("logo_history", []):
                # Idempotent via (company, valid_from_year, valid_to_year).
                # Le seed crée des entrées text-only (pas d'image fournie) :
                # l'admin uploadera les vrais fichiers plus tard via l'admin.
                _, created = CompanyLogoHistory.objects.update_or_create(
                    company=company,
                    valid_from_year=logo_data.get("valid_from_year"),
                    valid_to_year=logo_data.get("valid_to_year"),
                    defaults={"comment": logo_data.get("comment", "")},
                )
                if created:
                    logos_created += 1
        self.stdout.write(
            f"→ {flagships_enriched} studios flagships enrichis "
            f"({events_created} events, {links_created} liens externes, "
            f"{names_created} anciens noms, {logos_created} versions de logo)"
        )

        # 3. Platforms
        # update_or_create plutôt que get_or_create : les rows existantes
        # doivent récupérer release_year (et le manufacturer corrigé sur PC)
        # quand on rejoue le seed sur une base déjà peuplée.
        platforms_by_slug: dict[str, Platform] = {}
        for entry in PLATFORMS_DATA:
            manufacturer = (
                companies_by_slug.get(entry["manufacturer"]) if entry.get("manufacturer") else None
            )
            platform, _ = Platform.objects.update_or_create(
                slug=entry["slug"],
                defaults={
                    "name": entry["name"],
                    "abbreviation": entry["abbreviation"],
                    "manufacturer": manufacturer,
                    "release_year": entry.get("release_year"),
                },
            )
            platforms_by_slug[entry["slug"]] = platform
        self.stdout.write(f"→ {len(platforms_by_slug)} platforms en place")

        # 4. Age ratings (référence). Depuis 0019, `organization` est une FK
        # vers `RatingOrganization` (pré-seedée par la migration 0019). On
        # résout l'org par code avant le get_or_create de l'AgeRating.
        orgs_by_code = {o.code: o for o in RatingOrganization.objects.all()}
        ratings_by_key: dict[tuple[str, str], AgeRating] = {}
        for entry in AGE_RATINGS_DATA:
            org = orgs_by_code.get(entry["organization"])
            if not org:
                self.stdout.write(
                    self.style.WARNING(
                        f"⚠ RatingOrganization manquant: {entry['organization']} "
                        f"(rating {entry['code']})"
                    )
                )
                continue
            rating, _ = AgeRating.objects.get_or_create(
                organization=org,
                code=entry["code"],
                defaults={"label": entry["label"]},
            )
            ratings_by_key[(entry["organization"], entry["code"])] = rating
        self.stdout.write(f"→ {len(ratings_by_key)} age ratings en place")

        # 5. Content descriptors (référence) — même refactor FK que les age ratings.
        descriptors_by_key: dict[tuple[str, str], ContentDescriptor] = {}
        for entry in CONTENT_DESCRIPTORS_DATA:
            org = orgs_by_code.get(entry["organization"])
            if not org:
                self.stdout.write(
                    self.style.WARNING(
                        f"⚠ RatingOrganization manquant: {entry['organization']} "
                        f"(descriptor {entry['code']})"
                    )
                )
                continue
            descriptor, _ = ContentDescriptor.objects.get_or_create(
                organization=org,
                code=entry["code"],
                defaults={"label": entry["label"]},
            )
            descriptors_by_key[(entry["organization"], entry["code"])] = descriptor
        self.stdout.write(f"→ {len(descriptors_by_key)} content descriptors en place")

        # 6. Franchises (déduit depuis la liste des jeux)
        franchise_names = sorted({g["franchise"] for g in GAMES})
        franchises_by_name: dict[str, Franchise] = {}
        for name in franchise_names:
            franchise, _ = Franchise.objects.get_or_create(
                slug=slugify(name),
                defaults={"name": name},
            )
            franchises_by_name[name] = franchise
        self.stdout.write(f"→ {len(franchises_by_name)} franchises en place")

        # 7. Jeux (passe 1 : création/upsert sans parent_game)
        created = 0
        updated = 0
        games_by_slug: dict[str, Game] = {}
        for entry in GAMES:
            game_slug = slugify(entry["name"])
            game, was_created = Game.objects.get_or_create(
                slug=game_slug,
                defaults={
                    "name": entry["name"],
                    "description": entry["description"],
                    "category": entry.get("category", Game.Category.MAIN_GAME),
                    "status": entry.get("status", Game.Status.RELEASED),
                    "first_release_year": entry.get("year"),
                },
            )
            # Met à jour les champs simples si déjà présent (idempotence sur changement de seed)
            updated_any = False
            for field in ("name", "description"):
                if getattr(game, field) != entry[field]:
                    setattr(game, field, entry[field])
                    updated_any = True
            for src_key, dest_attr in (
                ("category", "category"),
                ("status", "status"),
                ("year", "first_release_year"),
            ):
                if src_key in entry and getattr(game, dest_attr) != entry[src_key]:
                    setattr(game, dest_attr, entry[src_key])
                    updated_any = True
                elif (
                    src_key not in entry
                    and dest_attr == "first_release_year"
                    and game.first_release_year is not None
                ):
                    # Si le seed a retiré l'année, on la nettoie
                    pass
            if updated_any:
                game.save()

            game.genres.set([genres_by_name[g] for g in entry["genres"]])
            game.franchises.set([franchises_by_name[entry["franchise"]]])

            # Tags : dérivés depuis genres/franchise (override possible via
            # `entry["tags"]` explicit dans _games_data.py).
            tag_names = _derive_tags_for_game(entry)
            game.tags.set([tags_by_name[t] for t in tag_names if t in tags_by_name])
            games_by_slug[game_slug] = game
            if was_created:
                created += 1
            else:
                updated += 1

        # 7bis. Passe 2 : résolution de parent_game maintenant que tous les slugs existent
        for entry in GAMES:
            parent_slug = entry.get("parent_slug")
            if not parent_slug:
                continue
            game = games_by_slug[slugify(entry["name"])]
            parent = games_by_slug.get(parent_slug)
            if parent and game.parent_game_id != parent.id:
                game.parent_game = parent
                game.save(update_fields=["parent_game"])

        # 7ter. Passe 3 : résolution de `included_games` pour les COLLECTION.
        # On lit `included_games_slugs` sur l'entrée, on .set() la M2M idempo-
        # tente (remplace l'état actuel par la liste exacte). Si un slug
        # référencé n'existe pas, on log un warning sans bloquer.
        for entry in GAMES:
            included_slugs = entry.get("included_games_slugs")
            if not included_slugs:
                continue
            game = games_by_slug[slugify(entry["name"])]
            included = []
            for slug in included_slugs:
                target = games_by_slug.get(slug)
                if not target:
                    self.stdout.write(
                        self.style.WARNING(
                            f"⚠ included_games_slugs introuvable: {slug} "
                            f"(collection {entry['name']})"
                        )
                    )
                    continue
                included.append(target)
            game.included_games.set(included)

        # 8. Companies / Releases / Age ratings par jeu
        # On ne supprime pas en bloc : on upsert. Pour les companies, on s'appuie
        # sur unique_together(game, company, role) pour idempotence.
        n_company_links = 0
        n_releases = 0
        n_ratings = 0
        for entry in GAMES:
            game = games_by_slug[slugify(entry["name"])]

            # GameCompany (DEVELOPER + PUBLISHER)
            for role_key, role_value in (
                ("developers", GameCompany.Role.DEVELOPER),
                ("publishers", GameCompany.Role.PUBLISHER),
            ):
                for company_slug in entry.get(role_key, []):
                    company = companies_by_slug.get(company_slug)
                    if not company:
                        self.stdout.write(
                            self.style.WARNING(
                                f"⚠ Company manquante: {company_slug} (jeu {entry['name']})"
                            )
                        )
                        continue
                    _, was_created = GameCompany.objects.get_or_create(
                        game=game,
                        company=company,
                        role=role_value,
                    )
                    if was_created:
                        n_company_links += 1

            # GameRelease : deux formats supportés.
            # 1. Legacy : `platforms: [slug, ...]` → 1 release worldwide par plateforme à year-01-01.
            # 2. Avancé : `releases: [{platform, edition?, is_worldwide?, countries?, barcode?, date?}]`.
            #    Le format `releases` a priorité s'il est présent.
            year = entry.get("year")
            default_date = date(year, 1, 1) if year else None
            release_specs = self._collect_release_specs(entry)
            for spec in release_specs:
                platform_slug = spec["platform"]
                platform = platforms_by_slug.get(platform_slug)
                if not platform:
                    self.stdout.write(
                        self.style.WARNING(
                            f"⚠ Platform manquante: {platform_slug} (jeu {entry['name']})"
                        )
                    )
                    continue

                # Si la spec spécifie un region_group (slug), on expand vers
                # ses countries (la M2M reste source de vérité ; le group est
                # juste un raccourci d'écriture dans le seed).
                country_codes = list(spec.get("countries", []))
                if spec.get("region_group") and not country_codes:
                    group = RegionGroup.objects.filter(slug=spec["region_group"]).first()
                    if not group:
                        self.stdout.write(
                            self.style.WARNING(
                                f"⚠ RegionGroup manquant: {spec['region_group']} (jeu {entry['name']})"
                            )
                        )
                    else:
                        country_codes = list(group.countries.values_list("code", flat=True))
                is_worldwide = spec.get("is_worldwide", not country_codes)
                # Normalisation : si countries non vide, is_worldwide forcé à False
                if country_codes:
                    is_worldwide = False
                edition = spec.get("edition", "")
                # Hash canonique (le signal le recalculerait, mais on l'écrit ici
                # pour pouvoir l'utiliser dans le get_or_create idempotent).
                hash_value = "WW" if is_worldwide else "-".join(sorted(set(country_codes)))

                release, was_created = GameRelease.objects.get_or_create(
                    game=game,
                    platform=platform,
                    edition=edition,
                    countries_hash=hash_value,
                    defaults={
                        "is_worldwide": is_worldwide,
                        "release_date": spec.get("release_date") or default_date,
                        "status": spec.get("status", GameRelease.Status.RELEASED),
                        "barcode": spec.get("barcode"),
                    },
                )
                if was_created:
                    n_releases += 1
                # Attache les countries (le signal va recalculer countries_hash)
                if country_codes:
                    countries = list(Country.objects.filter(code__in=country_codes))
                    missing = set(country_codes) - {c.code for c in countries}
                    if missing:
                        self.stdout.write(
                            self.style.WARNING(
                                f"⚠ Countries manquants: {missing} (jeu {entry['name']})"
                            )
                        )
                    release.countries.set(countries)

            # GameAgeRating : on lit pegi/esrb/usk/cero sur l'entrée
            for key, organization in _RATING_KEY_TO_ORG.items():
                code = entry.get(key)
                if not code:
                    continue
                rating = ratings_by_key.get((organization, code))
                if not rating:
                    self.stdout.write(
                        self.style.WARNING(
                            f"⚠ AgeRating manquant: {organization} {code} (jeu {entry['name']})"
                        )
                    )
                    continue
                _, was_created = GameAgeRating.objects.get_or_create(
                    game=game,
                    age_rating=rating,
                )
                if was_created:
                    n_ratings += 1

        # 8bis. GameAlternativeName : enrichissement multi-noms (alias, traductions,
        # romanisations) pour ~20 jeux représentatifs. Lookup par slug → on
        # skip silencieusement les entrées orphelines (game retiré du seed).
        n_alt_names = 0
        for slug, kind, name, language, comment in ALTERNATIVE_NAMES_DATA:
            game = games_by_slug.get(slug)
            if game is None:
                continue
            _, was_created = GameAlternativeName.objects.get_or_create(
                game=game,
                kind=kind,
                language=language,
                name=name,
                defaults={"comment": comment},
            )
            if was_created:
                n_alt_names += 1
        self.stdout.write(f"→ {n_alt_names} noms alternatifs créés")

        # 8ter. GameExternalLink : pour CHAQUE jeu seedé, génère 2 liens
        # automatiques (Wikipedia FR + IGDB) à partir du `name` / `slug`.
        # Les URLs Wikipedia peuvent 404 sur certains jeux (article inexistant
        # ou titre différent) mais c'est acceptable pour du seed démo —
        # l'admin pourra corriger via l'inline ensuite. Pour les jeux phares
        # listés dans EXTERNAL_LINKS_OVERRIDES, on crée en plus les liens
        # Steam/GOG/officiel avec leurs vraies URLs.
        n_ext_links = self._seed_external_links(games_by_slug)
        self.stdout.write(f"→ {n_ext_links} liens externes créés")

        # 9. Streaming : creators + playlists + videos pour 80% des jeux.
        n_creators_new, n_playlists_new, n_videos_new = self._seed_streaming(games_by_slug)
        self.stdout.write(
            f"→ {n_creators_new} creators / {n_playlists_new} playlists / "
            f"{n_videos_new} videos créés"
        )

        self.stdout.write(
            self.style.SUCCESS(
                f"✓ Seed terminée : {created} jeux créés, {updated} mis à jour. "
                f"{n_company_links} liens companies, {n_releases} releases, {n_ratings} age ratings.\n"
                f"Total : {Game.objects.count()} jeux, "
                f"{Franchise.objects.count()} franchises, "
                f"{Genre.objects.count()} genres, "
                f"{Company.objects.count()} companies, "
                f"{Platform.objects.count()} platforms, "
                f"{Creator.objects.count()} creators, "
                f"{Playlist.objects.count()} playlists, "
                f"{Video.objects.count()} videos."
            )
        )
