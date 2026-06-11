"""Tests anti-spam : honeypot, time-trap (token signé) et throttle.

La mécanique est partagée contact/report (FormTokenMixin + vue) : on la valide
sur l'endpoint contact, plus un test honeypot côté report pour verrouiller le
court-circuit dans les deux vues.
"""

import pytest
from feedback.models import ContactMessage, Report
from feedback.spam import generate_form_token
from feedback.views import ContactMessageCreateView
from rest_framework.throttling import ScopedRateThrottle, SimpleRateThrottle

pytestmark = pytest.mark.django_db

CONTACT_URL = "/v1/feedback/contact/"
REPORTS_URL = "/v1/feedback/reports/"


def _payload(form_token: str, **overrides) -> dict:
    data = {
        "name": "Alice",
        "email": "alice@example.com",
        "subject": "",
        "message": "Bonjour.",
        "form_token": form_token,
        "website": "",
    }
    data.update(overrides)
    return data


def test_form_token_endpoint_returns_token(api_client):
    response = api_client.get("/v1/feedback/form-token/")
    assert response.status_code == 200
    assert response.json()["token"]


def test_non_object_json_body_returns_400(api_client):
    # Un body JSON tableau/scalaire ne doit pas crasher le court-circuit
    # honeypot (pas de .get sur une liste) : 400 propre via le serializer.
    assert api_client.post(CONTACT_URL, ["spam"], format="json").status_code == 400
    assert api_client.post(REPORTS_URL, "spam", format="json").status_code == 400


def test_honeypot_filled_fakes_success_and_saves_nothing(api_client, form_token):
    # 201 plausible : le bot ne doit pas savoir qu'il est détecté.
    response = api_client.post(CONTACT_URL, _payload(form_token, website="https://spam.example"))
    assert response.status_code == 201
    assert ContactMessage.objects.count() == 0


def test_honeypot_short_circuits_reports_too(api_client, game, form_token):
    response = api_client.post(
        REPORTS_URL,
        {
            "game": game.id,
            "category": Report.Category.INCORRECT_INFO,
            "form_token": form_token,
            "website": "x",
        },
    )
    assert response.status_code == 201
    assert Report.objects.count() == 0


def test_missing_token_rejected(api_client, settings):
    settings.FEEDBACK_FORM_TOKEN_MIN_AGE = 0
    data = _payload("ignored")
    data.pop("form_token")
    response = api_client.post(CONTACT_URL, data)
    assert response.status_code == 400
    assert "form_token" in response.json()


def test_forged_token_rejected(api_client, settings):
    settings.FEEDBACK_FORM_TOKEN_MIN_AGE = 0
    response = api_client.post(CONTACT_URL, _payload("forged-token"))
    assert response.status_code == 400
    assert "form_token" in response.json()
    assert ContactMessage.objects.count() == 0


def test_expired_token_rejected(api_client, settings):
    settings.FEEDBACK_FORM_TOKEN_MIN_AGE = 0
    settings.FEEDBACK_FORM_TOKEN_MAX_AGE = -1
    response = api_client.post(CONTACT_URL, _payload(generate_form_token()))
    assert response.status_code == 400
    assert "form_token" in response.json()


def test_too_fast_submission_rejected(api_client, settings):
    # Un POST immédiat après émission du token = bot (un humain met plusieurs
    # secondes). Les clients légitimes attendent FEEDBACK_FORM_MIN_AGE_MS.
    settings.FEEDBACK_FORM_TOKEN_MIN_AGE = 3600
    response = api_client.post(CONTACT_URL, _payload(generate_form_token()))
    assert response.status_code == 400
    assert "form_token" in response.json()
    assert ContactMessage.objects.count() == 0


@pytest.fixture
def _force_contact_throttle():
    """DRF lie THROTTLE_RATES à l'import : on patch directement la classe
    (même pattern que catalogs/tests/test_search_throttle.py)."""
    original_classes = ContactMessageCreateView.throttle_classes
    original_rates = SimpleRateThrottle.THROTTLE_RATES
    ContactMessageCreateView.throttle_classes = [ScopedRateThrottle]
    SimpleRateThrottle.THROTTLE_RATES = {"contact": "2/hour"}
    yield
    ContactMessageCreateView.throttle_classes = original_classes
    SimpleRateThrottle.THROTTLE_RATES = original_rates


def test_contact_throttled_after_limit(api_client, settings, _force_contact_throttle):
    settings.FEEDBACK_FORM_TOKEN_MIN_AGE = 0
    statuses = [
        api_client.post(CONTACT_URL, _payload(generate_form_token())).status_code for _ in range(3)
    ]
    assert statuses[:2] == [201, 201]
    assert statuses[2] == 429


# ---------------------------------------------------------------------------
# Protection anti-spam sur /v1/feedback/reports/ (scope `report`).
#
# Le scope `contact` est déjà couvert ci-dessus ; le scope `report` utilise la
# même mécanique (FormTokenMixin + ScopedRateThrottle) mais via ReportCreateView.
# Un retrait accidentel du mixin sur ReportSerializer ou du throttle_scope sur
# ReportCreateView doit faire échouer ces tests.
# ---------------------------------------------------------------------------


@pytest.fixture
def _force_report_throttle():
    """Même pattern que _force_contact_throttle, appliqué à ReportCreateView.

    DRF lie THROTTLE_RATES à l'import — on patch directement la classe et les
    rates pour forcer le throttle dès la 3e requête dans ce test.
    """
    from feedback.views import ReportCreateView

    original_classes = ReportCreateView.throttle_classes
    original_rates = SimpleRateThrottle.THROTTLE_RATES
    ReportCreateView.throttle_classes = [ScopedRateThrottle]
    SimpleRateThrottle.THROTTLE_RATES = {"report": "2/hour"}
    yield
    ReportCreateView.throttle_classes = original_classes
    SimpleRateThrottle.THROTTLE_RATES = original_rates


def test_report_throttled_after_limit(api_client, settings, game, _force_report_throttle):
    """POST /v1/feedback/reports/ ×3 → [201, 201, 429].

    Vérifie que ReportCreateView porte bien un throttle_scope 'report' actif.
    """
    settings.FEEDBACK_FORM_TOKEN_MIN_AGE = 0

    def _post():
        return api_client.post(
            REPORTS_URL,
            {
                "game": game.id,
                "category": Report.Category.INCORRECT_INFO,
                "form_token": generate_form_token(),
                "website": "",
            },
        ).status_code

    statuses = [_post() for _ in range(3)]
    assert statuses[:2] == [201, 201]
    assert statuses[2] == 429


def test_report_missing_token_rejected(api_client, settings, game):
    """POST /v1/feedback/reports/ sans form_token → 400 avec clé 'form_token'.

    Vérifie que ReportSerializer hérite bien de FormTokenMixin : un retrait
    accidentel du mixin laisserait passer la requête sans contrôle.
    """
    settings.FEEDBACK_FORM_TOKEN_MIN_AGE = 0
    response = api_client.post(
        REPORTS_URL,
        {
            "game": game.id,
            "category": Report.Category.INCORRECT_INFO,
            "website": "",
            # form_token intentionnellement absent
        },
    )
    assert response.status_code == 400
    assert "form_token" in response.json()
    assert Report.objects.count() == 0


def test_report_forged_token_rejected(api_client, settings, game):
    """POST /v1/feedback/reports/ avec un token forgé → 400 avec clé 'form_token'.

    Verrouille le câblage validate_form_token de FormTokenMixin sur ReportSerializer.
    """
    settings.FEEDBACK_FORM_TOKEN_MIN_AGE = 0
    response = api_client.post(
        REPORTS_URL,
        {
            "game": game.id,
            "category": Report.Category.INCORRECT_INFO,
            "form_token": "token-totalement-forge",
            "website": "",
        },
    )
    assert response.status_code == 400
    assert "form_token" in response.json()
    assert Report.objects.count() == 0
