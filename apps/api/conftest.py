"""Fixtures pytest partagées par toutes les apps (`apps/` + `core/`).

Ne contient QUE les fixtures strictement identiques entre apps : le client API
et les utilisateurs de base. Les fixtures métier (jeux, creators, playlists,
pays…) restent dans le conftest local de chaque app car elles divergent d'une
app à l'autre (ex: `game_witcher` n'a pas la même forme côté catalogs et
streaming) — ne pas les remonter ici.
"""

import pytest
from django.contrib.auth import get_user_model
from django.core.cache import cache
from rest_framework.test import APIClient

User = get_user_model()


@pytest.fixture(autouse=True)
def _isolated_cache():
    """Repart d'un cache vide à chaque test : LocMemCache persiste entre les
    tests d'un même process pytest.

    Historiquement cette isolation était un effet de bord — l'invalidation
    ETag/sitemap tombait sur le fallback `cache.clear()` (LocMem n'a pas
    `delete_pattern`) à chaque save() catalogs/streaming, donc quasi chaque
    fixture vidait tout le cache. Depuis le passage à l'invalidation par bump
    de version (O(1), plus aucun clear global), on isole explicitement."""
    cache.clear()


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def user_alice(db) -> "User":
    return User.objects.create_user(username="alice", email="alice@example.com", password="pw")


@pytest.fixture
def user_bob(db) -> "User":
    return User.objects.create_user(username="bob", email="bob@example.com", password="pw")
