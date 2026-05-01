"""Services métier pour l'app streaming.

Sépare la logique d'orchestration (fetch + insert idempotent) de l'admin Django
pour rester testable sans RequestFactory.
"""

from __future__ import annotations

from dataclasses import dataclass

from django.conf import settings
from django.db import transaction

from .models import Playlist, Video
from .youtube import MissingAPIKeyError, fetch_playlist_videos

# `Video.order` est PositiveSmallIntegerField (max 32767). Une playlist YouTube
# en pratique ne dépasse jamais 5000 vidéos, mais on cap par sécurité.
_MAX_ORDER = 32767


@dataclass(frozen=True)
class ImportResult:
    """Résumé d'un import pour message flash admin."""

    created: int
    skipped_duplicates: int
    skipped_unavailable: int
    total_fetched: int


@transaction.atomic
def import_playlist_videos(playlist: Playlist, youtube_playlist_id: str) -> ImportResult:
    """Pré-génère les Video d'une Playlist depuis l'API YouTube.

    Idempotent : si (playlist, youtube_id) existe déjà → skip silencieusement,
    ce qui préserve les éditions admin (titre éditorial, subtitle, etc).
    Dédoublonne aussi au sein du fetch : YouTube peut renvoyer le même videoId
    à plusieurs positions (créateur qui réinsère sa propre vidéo). Seule la
    1ʳᵉ occurrence est créée, les suivantes comptent comme skipped_duplicates.
    """
    api_key = settings.YOUTUBE_API_KEY
    if not api_key:
        raise MissingAPIKeyError("YOUTUBE_API_KEY n'est pas configurée.")

    result = fetch_playlist_videos(youtube_playlist_id, api_key)
    seen_ids = set(playlist.videos.values_list("youtube_id", flat=True))

    to_create: list[Video] = []
    skipped_duplicates = 0
    for item in result["videos"]:
        youtube_id = item["youtube_id"][: Video.YOUTUBE_ID_MAX_LENGTH]
        if youtube_id in seen_ids:
            skipped_duplicates += 1
            continue
        seen_ids.add(youtube_id)
        to_create.append(
            Video(
                playlist=playlist,
                youtube_id=youtube_id,
                title=f"Épisode {item['position']}"[:200],
                subtitle=item["title_yt"][:300],
                duration_seconds=item["duration_seconds"],
                thumbnail_url=item["thumbnail_url"][:500],
                order=min(item["position"], _MAX_ORDER),
            )
        )

    if to_create:
        Video.objects.bulk_create(to_create)

    return ImportResult(
        created=len(to_create),
        skipped_duplicates=skipped_duplicates,
        skipped_unavailable=result["skipped_unavailable"],
        total_fetched=len(result["videos"]),
    )
