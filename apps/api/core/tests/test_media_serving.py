"""Headers de sécurité + cache sur le serving /media/ en dev.

La vue `_serve_media_with_cache` (core/urls.py, montée uniquement en DEBUG)
doit poser les mêmes headers que le `media/.htaccess` écrit en prod par
deploy/o2switch/deploy.sh : les SVG uploadés ne sont pas sanitisés
(catalogs/validators.py), donc ils ne doivent jamais être exécutables en
navigation directe sur le domaine API.
"""

import pytest
from django.test import RequestFactory

from core.urls import _serve_media_with_cache


@pytest.fixture
def media_root(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    return tmp_path


def _get_media(path: str):
    request = RequestFactory().get(f"/media/{path}")
    response = _serve_media_with_cache(request, path)
    # FileResponse streame depuis un handle ouvert — on ferme le fichier
    # directement (pas `response.close()`, qui enverrait `request_finished`
    # → `close_old_connections` → accès DB interdit sans la fixture `db`).
    response.file_to_stream.close()
    return response


def test_svg_is_downloaded_not_executed(media_root):
    (media_root / "icon.svg").write_text('<svg xmlns="http://www.w3.org/2000/svg"/>')

    response = _get_media("icon.svg")

    assert response["Content-Disposition"] == "attachment"
    assert response["Content-Security-Policy"] == "default-src 'none'"
    assert response["X-Content-Type-Options"] == "nosniff"


def test_svg_extension_check_is_case_insensitive(media_root):
    (media_root / "ICON.SVG").write_text('<svg xmlns="http://www.w3.org/2000/svg"/>')

    response = _get_media("ICON.SVG")

    assert response["Content-Disposition"] == "attachment"
    assert response["Content-Security-Policy"] == "default-src 'none'"


def test_raster_image_stays_inline_with_long_cache(media_root):
    (media_root / "cover.png").write_bytes(b"\x89PNG\r\n\x1a\n")

    response = _get_media("cover.png")

    # Pas de forçage du téléchargement pour les rasters (inoffensifs inline).
    assert "attachment" not in response.get("Content-Disposition", "")
    assert "Content-Security-Policy" not in response
    assert response["X-Content-Type-Options"] == "nosniff"
    assert response["Cache-Control"] == "public, max-age=31536000, immutable"
