"""Tests de régression sur le nombre de requêtes DB (streaming).

Lock le contrat de queries des hot paths : la list playlists (avec videos
nested prefetchés) et l'action `row-playlists` (qui résout la 1ʳᵉ vidéo de
chaque playlist via le prefetch `ordered_videos` — sans lui,
`get_first_video_youtube_id` ferait un N+1).

Ces bornes sont le filet de non-régression des refactors services à venir :
si une extraction casse un prefetch, le compteur explose et le test saute.
Bornes larges (variations Django/middleware/ETag) mais détectent un x2-x3.
"""

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from streaming.models import Playlist, Video


def _add_videos(playlist: Playlist, count: int) -> None:
    Video.objects.bulk_create(
        Video(
            playlist=playlist,
            youtube_id=f"yt{playlist.id:03d}{i:03d}",
            duration_seconds=600 + i,
            title=f"Episode {i}",
            order=i,
        )
        for i in range(count)
    )


@pytest.fixture
def creator_with_playlists(creator_alice, creator_bob, game_witcher, game_hades):
    """2 creators, 2 games, 3 playlists visibles avec plusieurs vidéos chacune
    — assez pour faire apparaître un N+1 s'il existe."""
    p1 = Playlist.objects.create(name="Witcher run", creator=creator_alice, game=game_witcher)
    p2 = Playlist.objects.create(name="Hades run", creator=creator_alice, game=game_hades)
    p3 = Playlist.objects.create(name="Bob plays", creator=creator_bob, game=game_witcher)
    for p in (p1, p2, p3):
        _add_videos(p, 3)
    return creator_alice


@pytest.mark.django_db
def test_playlists_list_query_count_bounded(api_client, creator_with_playlists):
    """`/v1/playlists/` : la list sérialise `videos` nested pour N playlists.
    Le prefetch doit garder le compte constant indépendamment du nombre de
    playlists/vidéos."""
    with CaptureQueriesContext(connection) as ctx:
        response = api_client.get("/v1/playlists/")
    assert response.status_code == 200
    assert len(ctx.captured_queries) <= 10, (
        f"Trop de queries pour la list playlists : {len(ctx.captured_queries)}. "
        "Probable régression de prefetch.\n"
        + "\n".join(q["sql"][:120] for q in ctx.captured_queries)
    )


@pytest.mark.django_db
def test_creator_games_query_count_bounded(api_client, creator_alice, genre_rpg):
    """`/v1/creators/<slug>/games/` sérialise N jeux via GameListSerializer.
    Le prefetch doit rester constant quel que soit le nombre de jeux (sinon
    N+1 sur genres/releases/age_ratings par jeu)."""
    from catalogs.models import Game

    for i in range(6):
        game = Game.objects.create(name=f"Game {i}", description="x")
        game.genres.add(genre_rpg)
        Playlist.objects.create(name=f"PL {i}", creator=creator_alice, game=game)

    with CaptureQueriesContext(connection) as ctx:
        response = api_client.get(f"/v1/creators/{creator_alice.slug}/games/")
    assert response.status_code == 200
    assert len(response.json()) == 6
    assert len(ctx.captured_queries) <= 10, (
        f"Trop de queries pour creator games : {len(ctx.captured_queries)}. "
        "Probable N+1 sur le prefetch des relations GameListSerializer.\n"
        + "\n".join(q["sql"][:120] for q in ctx.captured_queries)
    )


@pytest.mark.django_db
def test_row_playlists_query_count_bounded(api_client, creator_with_playlists):
    """`/v1/creators/<slug>/row-playlists/` : `get_first_video_youtube_id` lit
    `ordered_videos` (prefetché). Sans ce prefetch → 1 query par playlist."""
    slug = creator_with_playlists.slug
    with CaptureQueriesContext(connection) as ctx:
        response = api_client.get(f"/v1/creators/{slug}/row-playlists/")
    assert response.status_code == 200
    assert len(ctx.captured_queries) <= 10, (
        f"Trop de queries pour row-playlists : {len(ctx.captured_queries)}. "
        "Probable N+1 sur la résolution de la 1ʳᵉ vidéo (prefetch ordered_videos).\n"
        + "\n".join(q["sql"][:120] for q in ctx.captured_queries)
    )
