"""Tests du hardening des `upload_to` callables.

Vérifie que les extensions hostiles (php, exe, html, double extensions,
caractères non alphanum) sont rejetées et remplacées par le default.
"""

from catalogs.models import (
    asset_upload_to,
    country_flag_upload_to,
    region_group_flag_upload_to,
)


class _AssetStub:
    game_id = 1
    type = "HERO"
    order = 0


class _CountryStub:
    code = "FR"


class _RegionGroupStub:
    slug = "eu"


def test_asset_rejects_executable_extension():
    """`evil.exe` → fallback sur png (whitelist images raster)."""
    path = asset_upload_to(_AssetStub(), "evil.exe")
    assert path.endswith(".png")


def test_asset_strips_double_extension_to_last_only():
    """`evil.php.svg` → suffix=svg mais svg pas autorisé sur asset → fallback png."""
    path = asset_upload_to(_AssetStub(), "evil.php.svg")
    assert path.endswith(".png")


def test_asset_accepts_whitelisted_raster():
    assert asset_upload_to(_AssetStub(), "hero.PNG").endswith(".png")
    assert asset_upload_to(_AssetStub(), "hero.JPEG").endswith(".jpeg")
    assert asset_upload_to(_AssetStub(), "hero.webp").endswith(".webp")


def test_country_flag_accepts_svg_and_png():
    assert country_flag_upload_to(_CountryStub(), "fr.svg").endswith(".svg")
    assert country_flag_upload_to(_CountryStub(), "fr.png").endswith(".png")


def test_country_flag_rejects_html():
    """`fr.html` → fallback svg (default pour les drapeaux)."""
    assert country_flag_upload_to(_CountryStub(), "fr.html").endswith(".svg")


def test_region_group_flag_rejects_non_alphanum_extension():
    """Une extension contenant des caractères spéciaux est rejetée."""
    assert region_group_flag_upload_to(_RegionGroupStub(), "eu.s-vg").endswith(".svg")


def test_empty_filename_falls_back_to_default():
    assert asset_upload_to(_AssetStub(), "").endswith(".png")
    assert country_flag_upload_to(_CountryStub(), "").endswith(".svg")
