"""Tests de POST /v1/feedback/reports/ : cibles, cohérence catégorie ↔ cible."""

import pytest
from django.core import mail
from feedback.models import Report

pytestmark = pytest.mark.django_db

URL = "/v1/feedback/reports/"


def _payload(form_token: str, **overrides) -> dict:
    data = {
        "category": Report.Category.INCORRECT_INFO,
        "message": "",
        "email": "",
        "form_token": form_token,
        "website": "",
    }
    data.update(overrides)
    return data


def test_report_game(api_client, game, form_token):
    response = api_client.post(URL, _payload(form_token, game=game.id, message="Mauvaise année"))
    assert response.status_code == 201
    report = Report.objects.get()
    assert report.target == game
    assert report.status == Report.Status.NEW
    assert report.user is None


def test_report_company(api_client, company, form_token):
    response = api_client.post(
        URL, _payload(form_token, company=company.id, category=Report.Category.MISSING_INFO)
    )
    assert response.status_code == 201
    assert Report.objects.get().target == company


def test_report_video(api_client, video, form_token):
    response = api_client.post(
        URL, _payload(form_token, video=video.id, category=Report.Category.VIDEO_UNAVAILABLE)
    )
    assert response.status_code == 201
    assert Report.objects.get().target == video


def test_authenticated_user_is_attached(api_client, user_alice, game, form_token):
    api_client.force_authenticate(user_alice)
    api_client.post(URL, _payload(form_token, game=game.id))
    assert Report.objects.get().user == user_alice


def test_reporter_email_is_optional(api_client, game, form_token):
    response = api_client.post(URL, _payload(form_token, game=game.id, email="alice@example.com"))
    assert response.status_code == 201
    assert Report.objects.get().email == "alice@example.com"


def test_no_target_rejected(api_client, form_token):
    response = api_client.post(URL, _payload(form_token))
    assert response.status_code == 400
    assert Report.objects.count() == 0


def test_multiple_targets_rejected(api_client, game, video, form_token):
    response = api_client.post(URL, _payload(form_token, game=game.id, video=video.id))
    assert response.status_code == 400


def test_unknown_target_rejected(api_client, form_token):
    assert api_client.post(URL, _payload(form_token, game=999999)).status_code == 400


def test_video_category_invalid_on_game(api_client, game, form_token):
    response = api_client.post(
        URL, _payload(form_token, game=game.id, category=Report.Category.VIDEO_BROKEN)
    )
    assert response.status_code == 400
    assert "category" in response.json()


def test_game_category_invalid_on_video(api_client, video, form_token):
    response = api_client.post(
        URL, _payload(form_token, video=video.id, category=Report.Category.INCORRECT_INFO)
    )
    assert response.status_code == 400
    assert "category" in response.json()


def test_other_category_requires_message(api_client, game, form_token):
    response = api_client.post(
        URL, _payload(form_token, game=game.id, category=Report.Category.OTHER, message="  ")
    )
    assert response.status_code == 400
    assert "message" in response.json()


def test_other_category_with_message_accepted(api_client, video, form_token):
    response = api_client.post(
        URL,
        _payload(form_token, video=video.id, category=Report.Category.OTHER, message="Doublon"),
    )
    assert response.status_code == 201


def test_notification_sent(api_client, game, form_token, settings):
    settings.FEEDBACK_NOTIFICATION_EMAIL = "team@gamestackr.com"
    api_client.post(URL, _payload(form_token, game=game.id))
    assert len(mail.outbox) == 1
    assert "signalement" in mail.outbox[0].subject.lower()
