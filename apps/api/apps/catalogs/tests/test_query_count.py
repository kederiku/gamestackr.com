"""Tests de régression sur le nombre de requêtes DB.

Lock le contrat de queries pour les hot paths (list/detail games avec
plusieurs releases multi-pays). Si quelqu'un casse un prefetch ou ajoute
un SerializerMethodField qui fait du `values_list()`, ces tests sautent.

Pas de chiffre absolu (varie avec la config Django + middlewares) :
on capture une borne max et on alerte si elle est dépassée.
"""

import pytest
from catalogs.models import Company, GameRelease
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


@pytest.mark.django_db
def test_company_detail_query_count_bounded(
    api_client, company_fromsoftware, company_bandai, company_sony, country_jp, game_elden_ring
):
    """`/v1/companies/<slug>/` : le retrieve riche prefetch 5 relations
    (children, events.related_company, name_history, external_links) +
    select_related country/parent + annotate 3 compteurs. La borne max
    capture les régressions N+1 si quelqu'un oublie un prefetch.
    """
    from catalogs.models import (
        CompanyEvent,
        CompanyExternalLink,
        CompanyNameHistory,
        GameCompany,
    )

    # Construit un studio riche : parent + 2 children + 3 events
    # (dont un avec related_company) + 1 name_history + 3 external_links
    # + jeux dev/pub liés.
    company_fromsoftware.country = country_jp
    company_fromsoftware.parent = company_bandai
    company_fromsoftware.save()

    # Children : 2 enfants accrochés au studio.
    Company.objects.create(name="Child A", parent=company_fromsoftware)
    Company.objects.create(name="Child B", parent=company_fromsoftware)

    CompanyEvent.objects.create(
        company=company_fromsoftware, year=1986, kind="FOUNDED", title="Fondation"
    )
    CompanyEvent.objects.create(
        company=company_fromsoftware,
        year=2014,
        kind="ACQUIRED",
        title="Rachat",
        related_company=company_sony,
    )
    CompanyEvent.objects.create(
        company=company_fromsoftware, year=2024, kind="OTHER", title="Anniversaire"
    )

    CompanyNameHistory.objects.create(
        company=company_fromsoftware, name="Old Name", slug="old-name-from"
    )

    for kind in ("WIKIPEDIA", "OFFICIAL", "TWITTER"):
        CompanyExternalLink.objects.create(
            company=company_fromsoftware, kind=kind, url=f"https://example.com/{kind.lower()}"
        )

    # Jeux liés dans les deux rôles pour exercer les annotations
    # developed_count / published_count.
    GameCompany.objects.create(
        game=game_elden_ring, company=company_fromsoftware, role="DEVELOPER"
    )
    GameCompany.objects.create(
        game=game_elden_ring, company=company_fromsoftware, role="PUBLISHER"
    )

    with CaptureQueriesContext(connection) as ctx:
        response = api_client.get(f"/v1/companies/{company_fromsoftware.slug}/")
    assert response.status_code == 200
    # Borne large (12) pour absorber middleware/ETag/auth — l'objectif est
    # de détecter un x3 si quelqu'un casse un prefetch (N+1 sur children
    # ou events.related_company donnerait facilement 20+ queries).
    assert len(ctx.captured_queries) <= 12, (
        f"Trop de queries pour le detail company : {len(ctx.captured_queries)}. "
        f"Probable régression sur prefetch ou annotations. Queries:\n"
        + "\n".join(q["sql"][:120] for q in ctx.captured_queries)
    )
