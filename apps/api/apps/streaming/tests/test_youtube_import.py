"""Tests pour l'import YouTube playlist depuis l'admin Django.

Couvre :
- Parsing ISO 8601 (unit pur).
- `fetch_playlist_videos` avec respx (httpx mock).
- `import_playlist_videos` (idempotence, doublons, vidéos privées).
- Vue admin : POST avec session staff.
"""

from __future__ import annotations

import pytest
import respx
from django.contrib.auth import get_user_model
from django.test import Client
from django.urls import reverse
from httpx import Response
from streaming.models import Video
from streaming.services import import_playlist_videos
from streaming.youtube import (
    MissingAPIKeyError,
    PlaylistNotFoundError,
    QuotaExceededError,
    YouTubeAPIError,
    fetch_playlist_videos,
    parse_iso8601_duration,
)

PLAYLIST_ITEMS_URL = "https://www.googleapis.com/youtube/v3/playlistItems"
VIDEOS_URL = "https://www.googleapis.com/youtube/v3/videos"


# ---------- Fixtures ----------


@pytest.fixture
def staff_user(db):
    User = get_user_model()
    return User.objects.create_user(
        username="staff",
        password="pass-1234",
        is_staff=True,
        is_superuser=True,
    )


@pytest.fixture
def yt_key(settings):
    """Force une clé fictive pour que les services ne raise pas MissingAPIKeyError."""
    settings.YOUTUBE_API_KEY = "fake-key"
    return "fake-key"


# ---------- Helpers pour construire des payloads YouTube ----------


def _playlist_items_payload(items: list[dict], next_token: str | None = None) -> dict:
    payload: dict = {"items": items, "pageInfo": {"totalResults": len(items)}}
    if next_token:
        payload["nextPageToken"] = next_token
    return payload


def _make_item(
    *,
    video_id: str,
    position: int,
    title: str = "Real YouTube Title",
    privacy: str = "public",
) -> dict:
    return {
        "snippet": {
            "title": title,
            "position": position,
            "resourceId": {"videoId": video_id},
            "thumbnails": {"high": {"url": f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"}},
        },
        "status": {"privacyStatus": privacy},
    }


def _videos_payload(durations: dict[str, str]) -> dict:
    """`durations` : map youtube_id → "PT4M13S"."""
    return {
        "items": [
            {"id": vid, "contentDetails": {"duration": dur}} for vid, dur in durations.items()
        ]
    }


# ---------- 1. parse_iso8601_duration ----------


class TestParseIso8601:
    @pytest.mark.parametrize(
        "raw,expected",
        [
            ("PT4M13S", 253),
            ("PT1H", 3600),
            ("PT45S", 45),
            ("PT2H30M5S", 9005),
            ("PT0S", 0),
            ("PT1H30M", 5400),
        ],
    )
    def test_valid(self, raw, expected):
        assert parse_iso8601_duration(raw) == expected

    @pytest.mark.parametrize("raw", ["", "4M13S", "P1D", "garbage"])
    def test_invalid(self, raw):
        with pytest.raises(ValueError):
            parse_iso8601_duration(raw)


# ---------- 2. fetch_playlist_videos (mocked HTTP) ----------


@respx.mock
def test_fetch_playlist_videos_basic(yt_key):
    """3 vidéos publiques, 1 page, durées récupérées."""
    items = [
        _make_item(video_id="vid_aaa", position=0, title="Original Title 1"),
        _make_item(video_id="vid_bbb", position=1, title="Original Title 2"),
        _make_item(video_id="vid_ccc", position=2, title="Original Title 3"),
    ]
    respx.get(PLAYLIST_ITEMS_URL).mock(
        return_value=Response(200, json=_playlist_items_payload(items))
    )
    respx.get(VIDEOS_URL).mock(
        return_value=Response(
            200,
            json=_videos_payload({"vid_aaa": "PT4M13S", "vid_bbb": "PT2M", "vid_ccc": "PT1H5M"}),
        )
    )

    result = fetch_playlist_videos("PL_abc", yt_key)

    assert result["skipped_unavailable"] == 0
    assert [v["youtube_id"] for v in result["videos"]] == ["vid_aaa", "vid_bbb", "vid_ccc"]
    assert [v["position"] for v in result["videos"]] == [1, 2, 3]
    assert [v["duration_seconds"] for v in result["videos"]] == [253, 120, 3900]
    assert all(v["title_yt"].startswith("Original Title") for v in result["videos"])


@respx.mock
def test_fetch_skips_private_and_deleted(yt_key):
    """`Private video` titre marker + privacyStatus=private → skipped."""
    items = [
        _make_item(video_id="vid_ok", position=0, title="OK"),
        _make_item(video_id="vid_priv", position=1, title="Private video"),
        _make_item(video_id="vid_del", position=2, title="Deleted video"),
        _make_item(video_id="vid_hidden", position=3, title="Hidden", privacy="private"),
        _make_item(video_id="vid_ok2", position=4, title="OK2"),
    ]
    respx.get(PLAYLIST_ITEMS_URL).mock(
        return_value=Response(200, json=_playlist_items_payload(items))
    )
    respx.get(VIDEOS_URL).mock(
        return_value=Response(200, json=_videos_payload({"vid_ok": "PT1M", "vid_ok2": "PT2M"}))
    )

    result = fetch_playlist_videos("PL_abc", yt_key)

    assert [v["youtube_id"] for v in result["videos"]] == ["vid_ok", "vid_ok2"]
    assert result["skipped_unavailable"] == 3


@respx.mock
def test_fetch_handles_pagination(yt_key):
    """Suit nextPageToken jusqu'à épuisement."""
    page1 = [_make_item(video_id=f"v{i}", position=i, title=f"T{i}") for i in range(50)]
    page2 = [_make_item(video_id=f"v{i}", position=i, title=f"T{i}") for i in range(50, 100)]
    durations = {f"v{i}": "PT1M" for i in range(100)}

    # respx ne permet pas de switcher facilement par pageToken — on capture les
    # appels et renvoie les pages dans l'ordre.
    pages_iter = iter([page1, page2])
    next_tokens_iter = iter(["TOKEN_2", None])

    def items_handler(_request):
        items = next(pages_iter)
        token = next(next_tokens_iter)
        return Response(200, json=_playlist_items_payload(items, next_token=token))

    respx.get(PLAYLIST_ITEMS_URL).mock(side_effect=items_handler)
    respx.get(VIDEOS_URL).mock(return_value=Response(200, json=_videos_payload(durations)))

    result = fetch_playlist_videos("PL_big", yt_key)
    assert len(result["videos"]) == 100
    assert result["videos"][0]["position"] == 1
    assert result["videos"][-1]["position"] == 100


@respx.mock
def test_fetch_raises_playlist_not_found(yt_key):
    respx.get(PLAYLIST_ITEMS_URL).mock(
        return_value=Response(
            404,
            json={
                "error": {
                    "message": "Playlist not found.",
                    "errors": [{"reason": "playlistNotFound"}],
                }
            },
        )
    )
    with pytest.raises(PlaylistNotFoundError):
        fetch_playlist_videos("PL_missing", yt_key)


@respx.mock
def test_fetch_raises_quota_exceeded(yt_key):
    respx.get(PLAYLIST_ITEMS_URL).mock(
        return_value=Response(
            403,
            json={
                "error": {
                    "message": "Quota exceeded.",
                    "errors": [{"reason": "quotaExceeded"}],
                }
            },
        )
    )
    with pytest.raises(QuotaExceededError):
        fetch_playlist_videos("PL_x", yt_key)


@respx.mock
def test_fetch_unknown_4xx_raises_generic(yt_key):
    respx.get(PLAYLIST_ITEMS_URL).mock(return_value=Response(401, json={"error": {}}))
    with pytest.raises(YouTubeAPIError):
        fetch_playlist_videos("PL_x", yt_key)


def test_fetch_without_api_key_raises():
    with pytest.raises(MissingAPIKeyError):
        fetch_playlist_videos("PL_x", "")


# ---------- 3. import_playlist_videos service ----------


@respx.mock
@pytest.mark.django_db
def test_service_creates_videos_from_youtube(witcher_playlist, yt_key):
    """L'import crée les Video avec subtitle=titre YT, title='Épisode N'."""
    # La playlist a déjà 2 vidéos (abc12345678, def98765432 — cf conftest).
    items = [
        _make_item(video_id="new_aaa", position=0, title="Real YT 1"),
        _make_item(video_id="new_bbb", position=1, title="Real YT 2"),
    ]
    respx.get(PLAYLIST_ITEMS_URL).mock(
        return_value=Response(200, json=_playlist_items_payload(items))
    )
    respx.get(VIDEOS_URL).mock(
        return_value=Response(200, json=_videos_payload({"new_aaa": "PT5M", "new_bbb": "PT3M30S"}))
    )

    result = import_playlist_videos(witcher_playlist, "PL_test")

    assert result.created == 2
    assert result.skipped_duplicates == 0
    assert result.skipped_unavailable == 0
    new_videos = witcher_playlist.videos.filter(youtube_id__in=["new_aaa", "new_bbb"]).order_by(
        "order"
    )
    assert list(new_videos.values_list("title", flat=True)) == ["Épisode 1", "Épisode 2"]
    assert list(new_videos.values_list("subtitle", flat=True)) == ["Real YT 1", "Real YT 2"]
    assert list(new_videos.values_list("duration_seconds", flat=True)) == [300, 210]
    assert list(new_videos.values_list("order", flat=True)) == [1, 2]


@respx.mock
@pytest.mark.django_db
def test_service_total_fetched_counts_raw_youtube_items(witcher_playlist, yt_key):
    """`total_fetched` reflète le brut renvoyé par YouTube (importables +
    indisponibles), pas seulement les importables. Régression K6 : auparavant
    `total_fetched = len(videos importables)`, ce qui sous-comptait les vidéos
    privées/supprimées écartées."""
    items = [
        _make_item(video_id="pub_aaa", position=0, title="Public 1"),
        _make_item(video_id="priv_bbb", position=1, title="Private video", privacy="private"),
        _make_item(video_id="pub_ccc", position=2, title="Public 2"),
        _make_item(video_id="del_ddd", position=3, title="Deleted video"),
    ]
    respx.get(PLAYLIST_ITEMS_URL).mock(
        return_value=Response(200, json=_playlist_items_payload(items))
    )
    respx.get(VIDEOS_URL).mock(
        return_value=Response(200, json=_videos_payload({"pub_aaa": "PT5M", "pub_ccc": "PT3M"}))
    )

    result = import_playlist_videos(witcher_playlist, "PL_test")

    assert result.created == 2
    assert result.skipped_unavailable == 2
    # 2 importables + 2 indisponibles = 4 items bruts.
    assert result.total_fetched == 4


@respx.mock
@pytest.mark.django_db
def test_service_idempotent_skips_existing(witcher_playlist, yt_key):
    """Re-import : (playlist, youtube_id) déjà présent → skip + édition admin préservée."""
    # Modifier le titre admin de la 1ère vidéo existante avant le ré-import.
    existing = witcher_playlist.videos.get(youtube_id="abc12345678")
    existing.title = "MON TITRE CUSTOM ADMIN"
    existing.save()

    items = [
        _make_item(video_id="abc12345678", position=0, title="YT veut écraser"),
        _make_item(video_id="def98765432", position=1, title="YT autre titre"),
        _make_item(video_id="brand_new", position=2, title="Vraiment nouvelle"),
    ]
    respx.get(PLAYLIST_ITEMS_URL).mock(
        return_value=Response(200, json=_playlist_items_payload(items))
    )
    respx.get(VIDEOS_URL).mock(
        return_value=Response(
            200,
            json=_videos_payload(
                {"abc12345678": "PT1M", "def98765432": "PT2M", "brand_new": "PT3M"}
            ),
        )
    )

    result = import_playlist_videos(witcher_playlist, "PL_test")

    assert result.created == 1
    assert result.skipped_duplicates == 2
    # Le titre admin custom doit être préservé.
    existing.refresh_from_db()
    assert existing.title == "MON TITRE CUSTOM ADMIN"


@respx.mock
@pytest.mark.django_db
def test_service_skips_repeated_video_in_same_youtube_playlist(witcher_playlist, yt_key):
    """YouTube peut renvoyer le même videoId à plusieurs positions
    (créateur qui réinsère sa vidéo dans sa propre playlist).
    L'import doit créer 1 seule Video, pas crasher sur la contrainte unique.
    Régression: PLSsgp_njThCE62Olqer-9PqF0cPxcKmW0 contient '1O_2TNhHWZM' 2x.
    """
    items = [
        _make_item(video_id="repeat_xxx", position=0, title="1ère occurrence"),
        _make_item(video_id="other_yyy", position=1, title="Autre vidéo"),
        _make_item(video_id="repeat_xxx", position=2, title="2ème occurrence"),
    ]
    respx.get(PLAYLIST_ITEMS_URL).mock(
        return_value=Response(200, json=_playlist_items_payload(items))
    )
    respx.get(VIDEOS_URL).mock(
        return_value=Response(
            200, json=_videos_payload({"repeat_xxx": "PT5M", "other_yyy": "PT3M"})
        )
    )

    result = import_playlist_videos(witcher_playlist, "PL_test")

    assert result.created == 2
    assert result.skipped_duplicates == 1
    repeat = witcher_playlist.videos.get(youtube_id="repeat_xxx")
    assert repeat.order == 1
    assert repeat.subtitle == "1ère occurrence"


@respx.mock
@pytest.mark.django_db
def test_service_skips_youtube_id_too_long(witcher_playlist, yt_key):
    """Un item YouTube dont le youtube_id dépasse YOUTUBE_ID_MAX_LENGTH (15) est
    IGNORÉ proprement : aucune Video créée pour cet id, pas compté comme
    skipped_duplicates.

    Le long id passe la phase fetch_playlist_videos (YouTube renvoie bien sa
    durée), mais est filtré par le garde dans import_playlist_videos. Le
    total_fetched reflète les 3 items importables renvoyés par YouTube (les
    items avec durée valide, avant la garde service-level).
    """
    long_id = "A" * 20  # 20 chars > YOUTUBE_ID_MAX_LENGTH (15)
    items = [
        _make_item(video_id="valid_aaaa", position=0, title="Valid 1"),
        _make_item(video_id=long_id, position=1, title="Long ID"),
        _make_item(video_id="valid_bbbb", position=2, title="Valid 2"),
    ]
    respx.get(PLAYLIST_ITEMS_URL).mock(
        return_value=Response(200, json=_playlist_items_payload(items))
    )
    # On fournit une durée pour le long_id : il passe fetch_playlist_videos et
    # atteint la garde dans import_playlist_videos (sinon il serait compté dans
    # skipped_unavailable au niveau fetch, pas testé ici).
    respx.get(VIDEOS_URL).mock(
        return_value=Response(
            200,
            json=_videos_payload({"valid_aaaa": "PT1M", long_id: "PT90S", "valid_bbbb": "PT2M"}),
        )
    )

    result = import_playlist_videos(witcher_playlist, "PL_test")

    # 2 vidéos valides créées, l'item au long id est silencieusement ignoré.
    assert result.created == 2
    # L'item long n'est PAS compté dans skipped_duplicates.
    assert result.skipped_duplicates == 0
    # Aucune vidéo indisponible (toutes ont une durée côté YouTube).
    assert result.skipped_unavailable == 0
    # total_fetched = nb items qui ont passé fetch_playlist_videos (3 avec durée)
    # + skipped_unavailable (0) = 3.
    assert result.total_fetched == 3
    # L'id trop long n'est pas en base.
    assert not witcher_playlist.videos.filter(youtube_id=long_id).exists()
    # Les deux ids valides sont bien créés.
    assert witcher_playlist.videos.filter(youtube_id="valid_aaaa").exists()
    assert witcher_playlist.videos.filter(youtube_id="valid_bbbb").exists()


@respx.mock
@pytest.mark.django_db
def test_service_caps_order_at_max_order(witcher_playlist, yt_key):
    """Un item dont snippet.position ≥ 32767 (_MAX_ORDER) est créé avec
    order=32767 plutôt que de crasher (PositiveSmallIntegerField, max 32767).
    """
    items = [
        _make_item(video_id="order_ok", position=0, title="Normal order"),
        _make_item(video_id="order_cap", position=32767, title="At cap"),
        _make_item(video_id="order_over", position=99999, title="Over cap"),
    ]
    respx.get(PLAYLIST_ITEMS_URL).mock(
        return_value=Response(200, json=_playlist_items_payload(items))
    )
    respx.get(VIDEOS_URL).mock(
        return_value=Response(
            200,
            json=_videos_payload({"order_ok": "PT1M", "order_cap": "PT2M", "order_over": "PT3M"}),
        )
    )

    result = import_playlist_videos(witcher_playlist, "PL_test")

    assert result.created == 3
    # L'item à position=0 → order=min(0+1, 32767)=1 (positions 1-indexées dans
    # le service : position est incrémenté avant usage via enumerate/item logic).
    # On vérifie que les deux items à position ≥ 32767 sont cappés à 32767.
    at_cap = witcher_playlist.videos.get(youtube_id="order_cap")
    over_cap = witcher_playlist.videos.get(youtube_id="order_over")
    assert at_cap.order == 32767
    assert over_cap.order == 32767


@pytest.mark.django_db
def test_service_raises_when_api_key_missing(witcher_playlist, settings):
    settings.YOUTUBE_API_KEY = ""
    with pytest.raises(MissingAPIKeyError):
        import_playlist_videos(witcher_playlist, "PL_x")


@respx.mock
@pytest.mark.django_db
def test_service_handles_emoji_in_youtube_title(witcher_playlist, yt_key):
    """Les titres YouTube peuvent contenir des emojis 4-bytes UTF-8 (🎮, 🔥…).
    L'import doit les stocker tels quels sans 500. Régression : sur o2switch
    en prod, les tables `streaming_*` n'étaient pas en utf8mb4 par défaut →
    erreur 1366 'Incorrect string value' à l'INSERT. Cf. migration 0002 qui
    convertit les tables vers utf8mb4."""
    items = [
        _make_item(video_id="emoji_aaa", position=0, title="🎮 Let's Play Episode 1 🔥"),
        _make_item(video_id="emoji_bbb", position=1, title="✨ Final Boss 👑"),
    ]
    respx.get(PLAYLIST_ITEMS_URL).mock(
        return_value=Response(200, json=_playlist_items_payload(items))
    )
    respx.get(VIDEOS_URL).mock(
        return_value=Response(
            200,
            json=_videos_payload({"emoji_aaa": "PT5M", "emoji_bbb": "PT12M"}),
        )
    )

    result = import_playlist_videos(witcher_playlist, "PL_test")

    assert result.created == 2
    aaa = witcher_playlist.videos.get(youtube_id="emoji_aaa")
    assert aaa.subtitle == "🎮 Let's Play Episode 1 🔥"
    bbb = witcher_playlist.videos.get(youtube_id="emoji_bbb")
    assert bbb.subtitle == "✨ Final Boss 👑"


# ---------- 4. Vue admin (POST sur l'URL custom) ----------


@respx.mock
@pytest.mark.django_db
def test_admin_post_imports_and_redirects(staff_user, witcher_playlist, yt_key):
    items = [_make_item(video_id="admin_test", position=0, title="From admin")]
    respx.get(PLAYLIST_ITEMS_URL).mock(
        return_value=Response(200, json=_playlist_items_payload(items))
    )
    respx.get(VIDEOS_URL).mock(
        return_value=Response(200, json=_videos_payload({"admin_test": "PT2M"}))
    )

    client = Client()
    client.force_login(staff_user)
    url = reverse(
        "admin:streaming_playlist_import_youtube", kwargs={"object_id": witcher_playlist.pk}
    )
    response = client.post(url, {"youtube_playlist_id": "PL_my_playlist"})

    assert response.status_code == 302
    assert response.url == reverse(
        "admin:streaming_playlist_change", kwargs={"object_id": witcher_playlist.pk}
    )
    assert Video.objects.filter(playlist=witcher_playlist, youtube_id="admin_test").exists()


@pytest.mark.django_db
def test_admin_post_without_id_shows_error(staff_user, witcher_playlist, yt_key):
    client = Client()
    client.force_login(staff_user)
    url = reverse(
        "admin:streaming_playlist_import_youtube", kwargs={"object_id": witcher_playlist.pk}
    )
    response = client.post(url, {"youtube_playlist_id": "  "})
    # Pas de plantage — redirige avec un message flash error.
    assert response.status_code == 302


@pytest.mark.django_db
def test_admin_get_redirects(staff_user, witcher_playlist):
    """GET sur l'URL d'import → redirige vers le change form (pas d'action)."""
    client = Client()
    client.force_login(staff_user)
    url = reverse(
        "admin:streaming_playlist_import_youtube", kwargs={"object_id": witcher_playlist.pk}
    )
    response = client.get(url)
    assert response.status_code == 302
