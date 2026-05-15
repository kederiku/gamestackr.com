"""Tests de régression sur le nombre de requêtes DB.

Lock le contrat de queries pour les hot paths (list/detail games avec
plusieurs releases multi-pays). Si quelqu'un casse un prefetch ou ajoute
un SerializerMethodField qui fait du `values_list()`, ces tests sautent.

Pas de chiffre absolu (varie avec la config Django + middlewares) :
on capture une borne max et on alerte si elle est dépassée.
"""

import pytest
from catalogs.models import GameRelease
from django.test.utils import CaptureQueriesContext
from django.db import connection


@pytest.fixture
def witcher_with_multi_country_releases(
    game_witcher_3, platform_ps5, platform_pc, country_de, country_at, country_ch, country_pl
):
    """Game avec 3 releases multi-pays — exercice le prefetch countries."""
    dach = GameRelease.objects.create(game=game_witcher_3, platform=platform_ps5)
    dach.countries.add(country_de, country_at, country_ch)

    pl = GameRelease.objects.create(game=game_witcher_3, platform=platform_pc)
    pl.countries.add(country_pl)

    GameRelease.objects.create(
        game=game_witcher_3, platform=platform_pc, edition="Deluxe", is_worldwide=True
    )
    return game_witcher_3


@pytest.mark.django_db
def test_detail_query_count_bounded(api_client, witcher_with_multi_country_releases):
    """`/v1/games/<slug>/` : la fiche détail ne doit pas exploser en queries
    quand il y a plusieurs releases avec countries. Avant fix : ~10+ queries
    (1 par release.countries.values_list + 3 aggregates `_instance_last_updated`).
    Après fix : prefetch + in-memory aggregates → borne ~19 queries (incl.
    relations annexes : genres / franchises / tags / assets / companies /
    age_ratings / alternative_names / external_links + 1 subquery agrégat
    duration).
    """
    with CaptureQueriesContext(connection) as ctx:
        response = api_client.get("/v1/games/the-witcher-3/")
    assert response.status_code == 200
    # Borne large pour absorber les variations Django/middleware mais détecte
    # une régression majeure (>3x ce nombre = quelqu'un a cassé un prefetch).
    assert len(ctx.captured_queries) <= 20, (
        f"Trop de queries pour le detail game : {len(ctx.captured_queries)}. "
        f"Probable régression sur prefetch ou aggregates. Queries:\n"
        + "\n".join(q["sql"][:120] for q in ctx.captured_queries)
    )


@pytest.mark.django_db
def test_list_query_count_bounded(
    api_client, witcher_with_multi_country_releases, game_hades
):
    """`/v1/games/` : la liste ne doit pas exploser quand on a plusieurs jeux
    avec releases multi-pays. Le serializer list n'expose pas countries
    nested (juste `platforms`), donc bornage strict."""
    with CaptureQueriesContext(connection) as ctx:
        response = api_client.get("/v1/games/")
    assert response.status_code == 200
    assert len(ctx.captured_queries) <= 12
