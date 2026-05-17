"""Tests pour `/v1/companies/` — list, retrieve, filtre `has_games`."""

import pytest
from catalogs.models import (
    Company,
    CompanyEvent,
    CompanyExternalLink,
    CompanyLogoHistory,
    CompanyNameHistory,
    GameCompany,
)


@pytest.mark.django_db
def test_list_returns_all_companies(api_client, company_fromsoftware, company_bandai):
    response = api_client.get("/v1/companies/")
    assert response.status_code == 200
    slugs = {c["slug"] for c in response.json()["results"]}
    assert {company_fromsoftware.slug, company_bandai.slug}.issubset(slugs)


@pytest.mark.django_db
def test_has_games_filter_excludes_companies_without_games(
    api_client, company_fromsoftware, company_bandai, game_elden_ring
):
    """`?has_games=true` ne retourne que les studios ayant ≥1 jeu rattaché.
    company_fromsoftware est attaché à game_elden_ring via GameCompany ;
    company_bandai n'a aucun jeu → exclu."""
    GameCompany.objects.create(
        game=game_elden_ring, company=company_fromsoftware, role="DEVELOPER"
    )

    response = api_client.get("/v1/companies/?has_games=true")
    assert response.status_code == 200
    slugs = {c["slug"] for c in response.json()["results"]}
    assert company_fromsoftware.slug in slugs
    assert company_bandai.slug not in slugs


@pytest.mark.django_db
def test_has_games_dedupes_when_multiple_roles(
    api_client, company_fromsoftware, game_elden_ring
):
    """Un studio dev+publisher du même jeu ne doit pas être listé 2x.
    (Le filterset utilise `Count("games__game", distinct=True)`)."""
    GameCompany.objects.create(
        game=game_elden_ring, company=company_fromsoftware, role="DEVELOPER"
    )
    GameCompany.objects.create(
        game=game_elden_ring, company=company_fromsoftware, role="PUBLISHER"
    )
    response = api_client.get("/v1/companies/?has_games=true")
    slugs = [c["slug"] for c in response.json()["results"]]
    assert slugs.count(company_fromsoftware.slug) == 1


@pytest.mark.django_db
def test_search_filter_matches_substring(api_client):
    Company.objects.create(name="FromSoftware")
    Company.objects.create(name="From the Stars")
    Company.objects.create(name="Bandai Namco")

    response = api_client.get("/v1/companies/?search=from")
    names = {c["name"] for c in response.json()["results"]}
    assert names == {"FromSoftware", "From the Stars"}


@pytest.mark.django_db
def test_detail_includes_description_and_games_count(
    api_client, company_fromsoftware, game_elden_ring
):
    """Le retrieve sert `CompanyDetailSerializer` avec games_count annoté
    (jeux distincts, pas comptage des rôles)."""
    GameCompany.objects.create(
        game=game_elden_ring, company=company_fromsoftware, role="DEVELOPER"
    )
    GameCompany.objects.create(
        game=game_elden_ring, company=company_fromsoftware, role="PUBLISHER"
    )
    company_fromsoftware.description = "Studio japonais."
    company_fromsoftware.save()

    response = api_client.get(f"/v1/companies/{company_fromsoftware.slug}/")
    body = response.json()
    assert body["description"] == "Studio japonais."
    assert body["games_count"] == 1  # 1 jeu, pas 2 rôles


@pytest.mark.django_db
def test_detail_exposes_country_founded_status_and_logo_url(
    api_client, company_fromsoftware, country_jp
):
    """Les nouveaux champs riches (country, dates, status, logo_url)
    sont exposés. logo_url null si pas de fichier."""
    company_fromsoftware.country = country_jp
    company_fromsoftware.founded_year = 1986
    company_fromsoftware.status = Company.Status.ACTIVE
    company_fromsoftware.save()

    response = api_client.get(f"/v1/companies/{company_fromsoftware.slug}/")
    body = response.json()
    assert body["country"]["code"] == "JP"
    # Pas d'assertion sur `name` : Country.name est seedé en français en
    # dev ("Japon") mais l'API renvoie ce qui est en base.
    assert body["founded_year"] == 1986
    assert body["status"] == "ACTIVE"
    assert body["logo_url"] is None


@pytest.mark.django_db
def test_detail_exposes_parent_relation_and_children(
    api_client, company_fromsoftware, company_bandai
):
    """Le détail expose parent (CompanyMini) + children, et la relation typée."""
    # company_bandai est le parent de company_fromsoftware (fixture).
    company_fromsoftware.parent = company_bandai
    company_fromsoftware.parent_relation = Company.ParentRelation.OWNED_BY
    company_fromsoftware.save()

    # Detail enfant : voit son parent.
    response = api_client.get(f"/v1/companies/{company_fromsoftware.slug}/")
    body = response.json()
    assert body["parent"]["slug"] == company_bandai.slug
    assert body["parent_relation"] == "OWNED_BY"

    # Detail parent : voit ses children.
    response = api_client.get(f"/v1/companies/{company_bandai.slug}/")
    body = response.json()
    children_slugs = {c["slug"] for c in body["children"]}
    assert company_fromsoftware.slug in children_slugs


@pytest.mark.django_db
def test_detail_exposes_events_name_history_external_links(
    api_client, company_fromsoftware, company_bandai
):
    """Events / name_history / external_links sont sérialisés en imbrication."""
    CompanyEvent.objects.create(
        company=company_fromsoftware,
        year=1986,
        kind=CompanyEvent.Kind.FOUNDED,
        title="Fondation à Tokyo",
    )
    CompanyEvent.objects.create(
        company=company_fromsoftware,
        year=2014,
        kind=CompanyEvent.Kind.ACQUIRED,
        title="Acquisition par Kadokawa",
        related_company=company_bandai,  # fixture utilisée comme placeholder
    )
    CompanyNameHistory.objects.create(
        company=company_fromsoftware,
        name="Human Entertainment",
        slug="human-entertainment",
        valid_from_year=1986,
        valid_to_year=2001,
    )
    CompanyExternalLink.objects.create(
        company=company_fromsoftware,
        kind=CompanyExternalLink.Kind.WIKIPEDIA,
        url="https://en.wikipedia.org/wiki/FromSoftware",
    )

    response = api_client.get(f"/v1/companies/{company_fromsoftware.slug}/")
    body = response.json()
    assert len(body["events"]) == 2
    # Ordering par (year, month, id) — events seedés en 1986 puis 2014.
    assert body["events"][0]["year"] == 1986
    assert body["events"][1]["year"] == 2014
    assert body["events"][1]["related_company"]["slug"] == company_bandai.slug
    assert len(body["name_history"]) == 1
    assert body["name_history"][0]["slug"] == "human-entertainment"
    assert len(body["external_links"]) == 1
    assert body["external_links"][0]["kind"] == "WIKIPEDIA"


@pytest.mark.django_db
def test_detail_developed_and_published_count_distinct(
    api_client, company_fromsoftware, game_elden_ring
):
    """developed_count et published_count comptent les jeux distincts
    par rôle. Un même jeu dev+pub par le studio compte 1× dans chaque."""
    GameCompany.objects.create(
        game=game_elden_ring, company=company_fromsoftware, role="DEVELOPER"
    )
    GameCompany.objects.create(
        game=game_elden_ring, company=company_fromsoftware, role="PUBLISHER"
    )

    response = api_client.get(f"/v1/companies/{company_fromsoftware.slug}/")
    body = response.json()
    assert body["developed_count"] == 1
    assert body["published_count"] == 1
    assert body["games_count"] == 1  # toujours 1 jeu distinct


@pytest.mark.django_db
def test_old_slug_redirects_to_canonical_302(api_client, company_fromsoftware):
    """Un slug archivé dans CompanyNameHistory déclenche un 302 vers le
    slug canonique courant. Préserve les liens externes / SEO après rename."""
    CompanyNameHistory.objects.create(
        company=company_fromsoftware,
        name="Human Entertainment",
        slug="human-entertainment",
    )

    response = api_client.get("/v1/companies/human-entertainment/", follow=False)
    assert response.status_code == 302
    assert response["Location"] == f"/v1/companies/{company_fromsoftware.slug}/"


@pytest.mark.django_db
def test_old_slug_redirect_preserves_query_string(api_client, company_fromsoftware):
    CompanyNameHistory.objects.create(
        company=company_fromsoftware, name="X", slug="old-slug-x"
    )
    response = api_client.get("/v1/companies/old-slug-x/?foo=bar", follow=False)
    assert response.status_code == 302
    assert "?foo=bar" in response["Location"]


@pytest.mark.django_db
def test_old_slug_redirect_on_action_developed_games(api_client, company_fromsoftware):
    """Le redirect 302 s'applique aussi aux URLs imbriquées d'actions DRF.
    Garantit que le slug est remplacé sans casser le suffixe `/developed-games/`."""
    CompanyNameHistory.objects.create(
        company=company_fromsoftware, name="X", slug="old-slug-y"
    )
    response = api_client.get("/v1/companies/old-slug-y/developed-games/", follow=False)
    assert response.status_code == 302
    assert response["Location"].endswith(f"/{company_fromsoftware.slug}/developed-games/")


@pytest.mark.django_db
def test_404_when_slug_unknown_anywhere(api_client):
    response = api_client.get("/v1/companies/does-not-exist-anywhere/")
    assert response.status_code == 404


@pytest.mark.django_db
def test_developed_games_action_filters_role(
    api_client, company_fromsoftware, game_elden_ring, game_hades
):
    """developed-games ne retourne que les jeux où la company est DEVELOPER."""
    GameCompany.objects.create(
        game=game_elden_ring, company=company_fromsoftware, role="DEVELOPER"
    )
    GameCompany.objects.create(
        game=game_hades, company=company_fromsoftware, role="PUBLISHER"
    )

    response = api_client.get(f"/v1/companies/{company_fromsoftware.slug}/developed-games/")
    assert response.status_code == 200
    slugs = {g["slug"] for g in response.json()["results"]}
    assert game_elden_ring.slug in slugs
    assert game_hades.slug not in slugs


@pytest.mark.django_db
def test_published_games_action_filters_role(
    api_client, company_fromsoftware, game_elden_ring, game_hades
):
    GameCompany.objects.create(
        game=game_elden_ring, company=company_fromsoftware, role="DEVELOPER"
    )
    GameCompany.objects.create(
        game=game_hades, company=company_fromsoftware, role="PUBLISHER"
    )

    response = api_client.get(f"/v1/companies/{company_fromsoftware.slug}/published-games/")
    assert response.status_code == 200
    slugs = {g["slug"] for g in response.json()["results"]}
    assert game_hades.slug in slugs
    assert game_elden_ring.slug not in slugs


@pytest.mark.django_db
def test_company_clean_rejects_self_parent(company_fromsoftware):
    """clean() détecte le cycle profondeur 1 (auto-référence directe)."""
    from django.core.exceptions import ValidationError

    company_fromsoftware.parent = company_fromsoftware
    with pytest.raises(ValidationError):
        company_fromsoftware.save()


@pytest.mark.django_db
def test_company_clean_rejects_cycle_depth_2(company_fromsoftware, company_bandai):
    """clean() détecte le cycle à profondeur 2 (a → b → a)."""
    from django.core.exceptions import ValidationError

    company_bandai.parent = company_fromsoftware
    company_bandai.save()  # a → b ok

    company_fromsoftware.parent = company_bandai
    with pytest.raises(ValidationError):
        company_fromsoftware.save()  # b → a fermerait le cycle


@pytest.mark.django_db
def test_company_clean_rejects_cycle_depth_3(company_fromsoftware, company_bandai, company_sony):
    """clean() remonte la hiérarchie sur plusieurs niveaux : a → b → c → a
    doit être rejeté. Garantit que la détection ne s'arrête pas à depth 2."""
    from django.core.exceptions import ValidationError

    # Construit a (fromsoftware) → b (bandai) → c (sony)
    company_bandai.parent = company_fromsoftware
    company_bandai.save()
    company_sony.parent = company_bandai
    company_sony.save()

    # Tentative de fermer le cycle : fromsoftware.parent = sony
    company_fromsoftware.parent = company_sony
    with pytest.raises(ValidationError):
        company_fromsoftware.save()


@pytest.mark.django_db
def test_company_delete_sets_child_parent_null(company_fromsoftware, company_bandai):
    """FK self avec on_delete=SET_NULL : supprimer un parent met les
    enfants en parent=None plutôt que de les CASCADE-delete (rien ne se
    perd, juste un lien rompu)."""
    company_bandai.parent = company_fromsoftware
    company_bandai.save()

    company_fromsoftware.delete()

    company_bandai.refresh_from_db()
    assert company_bandai.parent_id is None
    # L'enfant doit toujours exister.
    assert Company.objects.filter(pk=company_bandai.pk).exists()


@pytest.mark.django_db
def test_company_logo_upload_accepts_png_and_svg(company_fromsoftware):
    """Le champ logo accepte PNG et SVG via validate_image_or_svg, et le
    path stocké suit le pattern companies/logos/<slug>.<ext>."""
    import io

    from django.core.files.uploadedfile import SimpleUploadedFile
    from PIL import Image as PILImage

    # PNG : 1×1 pixel valide.
    buf = io.BytesIO()
    PILImage.new("RGB", (1, 1), color="red").save(buf, format="PNG")
    png_file = SimpleUploadedFile("logo.png", buf.getvalue(), content_type="image/png")
    company_fromsoftware.logo = png_file
    company_fromsoftware.save()
    assert company_fromsoftware.logo.name == f"companies/logos/{company_fromsoftware.slug}.png"

    # SVG : contenu vectoriel valide (sniff <svg>).
    svg_bytes = b'<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>'
    svg_file = SimpleUploadedFile("logo.svg", svg_bytes, content_type="image/svg+xml")
    company_fromsoftware.logo = svg_file
    company_fromsoftware.save()
    assert company_fromsoftware.logo.name == f"companies/logos/{company_fromsoftware.slug}.svg"


@pytest.mark.django_db
def test_old_slug_redirect_does_not_partial_match(api_client, company_fromsoftware):
    """Le redirect 302 utilise une regex ancrée — un slug qui contient
    un slug archivé en préfixe ne doit PAS déclencher la redirection."""
    CompanyNameHistory.objects.create(
        company=company_fromsoftware, name="X", slug="from"
    )
    # `/from/` doit rediriger (slug entier match)…
    r1 = api_client.get("/v1/companies/from/", follow=False)
    assert r1.status_code == 302
    # …mais `/from-the-stars/` (slug différent qui contient "from") ne doit
    # PAS rediriger (404 attendu car ce slug n'existe nulle part).
    r2 = api_client.get("/v1/companies/from-the-stars/", follow=False)
    assert r2.status_code == 404


@pytest.mark.django_db
def test_company_check_constraint_closed_after_founded(company_fromsoftware):
    """closed_year doit être ≥ founded_year (CheckConstraint DB)."""
    from django.db.utils import IntegrityError

    company_fromsoftware.founded_year = 2010
    company_fromsoftware.closed_year = 2005
    with pytest.raises(IntegrityError):
        company_fromsoftware.save()


@pytest.mark.django_db
def test_company_name_history_slug_global_uniqueness(company_fromsoftware, company_bandai):
    """Deux CompanyNameHistory ne peuvent pas partager le même slug
    (sinon le redirect 302 serait ambigu)."""
    from django.db.utils import IntegrityError

    CompanyNameHistory.objects.create(
        company=company_fromsoftware, name="X", slug="ambiguous-slug"
    )
    with pytest.raises(IntegrityError):
        CompanyNameHistory.objects.create(
            company=company_bandai, name="Y", slug="ambiguous-slug"
        )


def _png_uploaded_file(name: str = "logo.png"):
    """Helper : génère un SimpleUploadedFile PNG 1×1 valide pour les tests
    d'upload (validate_image_or_svg sniff le contenu PIL)."""
    import io

    from django.core.files.uploadedfile import SimpleUploadedFile
    from PIL import Image as PILImage

    buf = io.BytesIO()
    PILImage.new("RGB", (1, 1), color="red").save(buf, format="PNG")
    return SimpleUploadedFile(name, buf.getvalue(), content_type="image/png")


@pytest.mark.django_db
def test_company_logo_history_serialized_in_detail(api_client, company_fromsoftware):
    """Le détail CompanyDetail expose `logo_history` en array trié par
    valid_from_year. Chaque entrée a image_url + dates + comment."""
    CompanyLogoHistory.objects.create(
        company=company_fromsoftware,
        image=_png_uploaded_file(),
        valid_from_year=1994,
        valid_to_year=2002,
        comment="V1",
    )
    CompanyLogoHistory.objects.create(
        company=company_fromsoftware,
        image=_png_uploaded_file("logo2.png"),
        valid_from_year=2002,
        valid_to_year=2014,
        comment="V2",
    )

    response = api_client.get(f"/v1/companies/{company_fromsoftware.slug}/")
    body = response.json()
    assert len(body["logo_history"]) == 2
    # Trié par valid_from_year (asc).
    assert body["logo_history"][0]["valid_from_year"] == 1994
    assert body["logo_history"][1]["valid_from_year"] == 2002
    assert body["logo_history"][0]["image_url"]  # URL absolue exposée
    assert body["logo_history"][0]["comment"] == "V1"


@pytest.mark.django_db
def test_logo_changed_event_exposes_logo_history(api_client, company_fromsoftware):
    """Un CompanyEvent kind=LOGO_CHANGED avec FK logo_history → le
    serializer expose le nested logo_history avec image_url."""
    logo = CompanyLogoHistory.objects.create(
        company=company_fromsoftware,
        image=_png_uploaded_file(),
        valid_from_year=2014,
    )
    CompanyEvent.objects.create(
        company=company_fromsoftware,
        year=2014,
        kind=CompanyEvent.Kind.LOGO_CHANGED,
        title="Refonte logo",
        logo_history=logo,
    )

    response = api_client.get(f"/v1/companies/{company_fromsoftware.slug}/")
    body = response.json()
    event = next(e for e in body["events"] if e["kind"] == "LOGO_CHANGED")
    assert event["logo_history"] is not None
    assert event["logo_history"]["image_url"]
    assert event["logo_history"]["valid_from_year"] == 2014


@pytest.mark.django_db
def test_company_logo_history_upload_path_uses_year_suffix(company_fromsoftware):
    """Le path versionné contient l'année de validité pour éviter les
    collisions entre versions d'un même studio (cf.
    _company_logo_history_upload_to)."""
    logo = CompanyLogoHistory.objects.create(
        company=company_fromsoftware,
        image=_png_uploaded_file(),
        valid_from_year=2014,
    )
    assert logo.image.name == f"companies/logos/history/{company_fromsoftware.slug}-2014.png"


@pytest.mark.django_db
def test_developed_games_ordering_param_whitelist(
    api_client, company_fromsoftware, game_elden_ring, game_hades
):
    """`?ordering=name` → tri alpha asc. `?ordering=invalid` → fallback
    sur le default `-first_release_year` (sécurité whitelist)."""
    GameCompany.objects.create(
        game=game_elden_ring, company=company_fromsoftware, role="DEVELOPER"
    )
    GameCompany.objects.create(
        game=game_hades, company=company_fromsoftware, role="DEVELOPER"
    )

    response = api_client.get(
        f"/v1/companies/{company_fromsoftware.slug}/developed-games/?ordering=name"
    )
    names = [g["name"] for g in response.json()["results"]]
    assert names == sorted(names)

    # Whitelist : ordering invalide → on retombe sur le default sans 400.
    response = api_client.get(
        f"/v1/companies/{company_fromsoftware.slug}/developed-games/?ordering=description"
    )
    assert response.status_code == 200


@pytest.mark.django_db
def test_developed_games_decade_filter(
    api_client, company_fromsoftware, game_elden_ring, game_hades
):
    """`?decade=2010` ne renvoie que les jeux dont first_release_year ∈ [2010, 2020)."""
    game_elden_ring.first_release_year = 2022
    game_elden_ring.save()
    game_hades.first_release_year = 2018
    game_hades.save()
    GameCompany.objects.create(
        game=game_elden_ring, company=company_fromsoftware, role="DEVELOPER"
    )
    GameCompany.objects.create(
        game=game_hades, company=company_fromsoftware, role="DEVELOPER"
    )

    response = api_client.get(
        f"/v1/companies/{company_fromsoftware.slug}/developed-games/?decade=2010"
    )
    slugs = {g["slug"] for g in response.json()["results"]}
    assert game_hades.slug in slugs  # 2018 ∈ [2010, 2020)
    assert game_elden_ring.slug not in slugs  # 2022 hors range

    response = api_client.get(
        f"/v1/companies/{company_fromsoftware.slug}/developed-games/?decade=2020"
    )
    slugs = {g["slug"] for g in response.json()["results"]}
    assert game_elden_ring.slug in slugs


@pytest.mark.django_db
def test_developed_games_search_param_icontains(
    api_client, company_fromsoftware, game_elden_ring, game_hades
):
    """`?q=elden` filtre par icontains sur Game.name. Note : `?q=` plutôt
    que `?search=` pour éviter la collision avec SearchFilter du viewset
    qui filtre sur Company.name au niveau de get_object() (→ 404)."""
    GameCompany.objects.create(
        game=game_elden_ring, company=company_fromsoftware, role="DEVELOPER"
    )
    GameCompany.objects.create(
        game=game_hades, company=company_fromsoftware, role="DEVELOPER"
    )

    response = api_client.get(
        f"/v1/companies/{company_fromsoftware.slug}/developed-games/?q=elden"
    )
    slugs = {g["slug"] for g in response.json()["results"]}
    assert slugs == {game_elden_ring.slug}


@pytest.mark.django_db
def test_games_decades_action_groups_by_decade_and_role(
    api_client, company_fromsoftware, game_elden_ring, game_hades
):
    """`/games-decades/` retourne [{decade, role, count}] avec GROUP BY
    décennie + rôle. Filtre les rows avec first_release_year null."""
    game_elden_ring.first_release_year = 2022
    game_elden_ring.save()
    game_hades.first_release_year = 2018
    game_hades.save()
    GameCompany.objects.create(
        game=game_elden_ring, company=company_fromsoftware, role="DEVELOPER"
    )
    GameCompany.objects.create(
        game=game_hades, company=company_fromsoftware, role="DEVELOPER"
    )
    GameCompany.objects.create(
        game=game_hades, company=company_fromsoftware, role="PUBLISHER"
    )

    response = api_client.get(
        f"/v1/companies/{company_fromsoftware.slug}/games-decades/"
    )
    assert response.status_code == 200
    body = response.json()
    # Une row par (decade, role) avec count.
    entries = {(r["decade"], r["role"]): r["count"] for r in body}
    assert entries[(2010, "DEVELOPER")] == 1  # Hades 2018
    assert entries[(2020, "DEVELOPER")] == 1  # Elden Ring 2022
    assert entries[(2010, "PUBLISHER")] == 1  # Hades aussi publisher
