"""Client minimal pour l'API YouTube Data v3 (lecture seule, playlist + videos).

Isolé de Django pour faciliter les tests unitaires et le mocking via respx.
N'utilise que httpx — pas de google-api-python-client (overkill pour 2 endpoints).
"""

from __future__ import annotations

import re
from collections.abc import Iterator
from typing import TYPE_CHECKING, Any, TypedDict

import httpx

if TYPE_CHECKING:
    from collections.abc import Sequence

YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3"
PLAYLIST_PAGE_SIZE = 50
VIDEOS_BATCH_SIZE = 50

# Vidéos privées/supprimées : YouTube renvoie un titre marker à la place.
SKIP_TITLES = frozenset({"Private video", "Deleted video"})

# ISO 8601 durée (pas de jours en YouTube — vidéos au max ~12h).
_DURATION_RE = re.compile(r"^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$")


class YouTubeAPIError(Exception):
    """Erreur générique côté API YouTube (4xx/5xx non typée)."""


class PlaylistNotFoundError(YouTubeAPIError):
    """Playlist inexistante ou privée (404 playlistNotFound)."""


class QuotaExceededError(YouTubeAPIError):
    """Quota journalier épuisé (403 quotaExceeded). Reset à 00:00 PT."""


class MissingAPIKeyError(YouTubeAPIError):
    """`settings.YOUTUBE_API_KEY` non configurée."""


class FetchedVideo(TypedDict):
    youtube_id: str
    position: int  # 1-indexed dans la playlist YouTube
    title_yt: str  # `snippet.title` original
    thumbnail_url: str
    duration_seconds: int


class FetchResult(TypedDict):
    """Retourne les vidéos importables + un compteur des items écartés."""

    videos: list[FetchedVideo]
    skipped_unavailable: int


def parse_iso8601_duration(value: str) -> int:
    """Convertit "PT4M13S" → 253 secondes. Lève ValueError si format inconnu."""
    match = _DURATION_RE.match(value)
    if not match:
        raise ValueError(f"Durée ISO 8601 invalide : {value!r}")
    hours, minutes, seconds = match.groups()
    # "PT" sans aucun composant H/M/S matche le regex mais n'a pas de sens :
    # on le traite comme invalide plutôt que de retourner 0 silencieusement.
    if hours is None and minutes is None and seconds is None:
        raise ValueError(f"Durée ISO 8601 invalide : {value!r}")
    return int(hours or 0) * 3600 + int(minutes or 0) * 60 + int(seconds or 0)


def _pick_thumbnail(thumbnails: dict[str, Any]) -> str:
    """high → medium → default → "" (les thumbnails YouTube peuvent être absentes)."""
    for size in ("high", "medium", "default"):
        url = thumbnails.get(size, {}).get("url")
        if url:
            return url
    return ""


def _raise_for_status(response: httpx.Response) -> None:
    """Mappe les erreurs YouTube typées (reason) sur nos exceptions, sinon YouTubeAPIError."""
    if response.is_success:
        return
    try:
        payload = response.json()
        reason = payload["error"]["errors"][0].get("reason", "")
        message = payload["error"].get("message", response.text)
    except (ValueError, KeyError, IndexError):
        reason, message = "", response.text

    if response.status_code == 404 or reason == "playlistNotFound":
        raise PlaylistNotFoundError(message)
    if reason in {"quotaExceeded", "rateLimitExceeded"}:
        raise QuotaExceededError(message)
    raise YouTubeAPIError(f"HTTP {response.status_code} ({reason}): {message}")


def _get_with_retry(client: httpx.Client, url: str, params: dict[str, Any]) -> httpx.Response:
    """1 retry sur 5xx, jamais sur 4xx."""
    response = client.get(url, params=params)
    if 500 <= response.status_code < 600:
        response = client.get(url, params=params)
    _raise_for_status(response)
    return response


def _iter_playlist_items(
    client: httpx.Client, playlist_id: str, api_key: str
) -> Iterator[dict[str, Any]]:
    """Yield chaque item brut de playlistItems.list, en suivant nextPageToken."""
    page_token: str | None = None
    while True:
        params: dict[str, Any] = {
            "part": "snippet,status",
            "playlistId": playlist_id,
            "maxResults": PLAYLIST_PAGE_SIZE,
            "key": api_key,
        }
        if page_token:
            params["pageToken"] = page_token
        response = _get_with_retry(client, f"{YOUTUBE_API_BASE}/playlistItems", params)
        payload = response.json()
        yield from payload.get("items", [])
        page_token = payload.get("nextPageToken")
        if not page_token:
            return


def _fetch_durations(
    client: httpx.Client, video_ids: Sequence[str], api_key: str
) -> dict[str, int]:
    """Map youtube_id → duration_seconds via videos.list, par chunks de 50."""
    durations: dict[str, int] = {}
    for start in range(0, len(video_ids), VIDEOS_BATCH_SIZE):
        chunk = video_ids[start : start + VIDEOS_BATCH_SIZE]
        params = {
            "part": "contentDetails",
            "id": ",".join(chunk),
            "maxResults": VIDEOS_BATCH_SIZE,
            "key": api_key,
        }
        response = _get_with_retry(client, f"{YOUTUBE_API_BASE}/videos", params)
        for item in response.json().get("items", []):
            iso = item.get("contentDetails", {}).get("duration")
            if iso:
                try:
                    durations[item["id"]] = parse_iso8601_duration(iso)
                except ValueError:
                    continue
    return durations


def fetch_playlist_videos(
    playlist_id: str,
    api_key: str,
    *,
    http: httpx.Client | None = None,
) -> FetchResult:
    """Récupère toutes les vidéos publiques d'une playlist YouTube.

    Filtre silencieusement les vidéos privées/supprimées et retourne le compteur
    `skipped_unavailable` pour feedback admin. La position est 1-indexed
    (= snippet.position + 1). Les vidéos sans durée récupérable sont aussi
    écartées (rares : suppression entre les deux appels).
    """
    if not api_key:
        raise MissingAPIKeyError("YOUTUBE_API_KEY n'est pas configurée.")

    timeout = httpx.Timeout(connect=5.0, read=10.0, write=10.0, pool=5.0)
    owns_client = http is None
    client = http or httpx.Client(timeout=timeout)
    try:
        # 1. Liste les items + filtre les vidéos non publiques.
        candidates: list[FetchedVideo] = []
        skipped_unavailable = 0
        for item in _iter_playlist_items(client, playlist_id, api_key):
            snippet = item.get("snippet", {})
            status = item.get("status", {})
            title = snippet.get("title", "")
            if title in SKIP_TITLES:
                skipped_unavailable += 1
                continue
            if status.get("privacyStatus") not in (None, "public", "unlisted"):
                skipped_unavailable += 1
                continue
            video_id = snippet.get("resourceId", {}).get("videoId")
            if not video_id:
                skipped_unavailable += 1
                continue
            candidates.append(
                FetchedVideo(
                    youtube_id=video_id,
                    position=int(snippet.get("position", 0)) + 1,
                    title_yt=title,
                    thumbnail_url=_pick_thumbnail(snippet.get("thumbnails", {})),
                    duration_seconds=0,  # rempli ci-dessous
                )
            )

        if not candidates:
            return FetchResult(videos=[], skipped_unavailable=skipped_unavailable)

        # 2. Récupère les durées (videos.list).
        durations = _fetch_durations(client, [c["youtube_id"] for c in candidates], api_key)

        # 3. Filtre les vidéos sans durée et map.
        videos: list[FetchedVideo] = []
        for c in candidates:
            if c["youtube_id"] not in durations:
                skipped_unavailable += 1
                continue
            videos.append(
                FetchedVideo(
                    youtube_id=c["youtube_id"],
                    position=c["position"],
                    title_yt=c["title_yt"],
                    thumbnail_url=c["thumbnail_url"],
                    duration_seconds=durations[c["youtube_id"]],
                )
            )
        return FetchResult(videos=videos, skipped_unavailable=skipped_unavailable)
    finally:
        if owns_client:
            client.close()
