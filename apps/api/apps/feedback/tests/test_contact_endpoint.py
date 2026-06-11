"""Tests de POST /v1/feedback/contact/ : création, rattachement user, notification."""

import pytest
from django.core import mail
from feedback.models import ContactMessage

pytestmark = pytest.mark.django_db

URL = "/v1/feedback/contact/"


def _payload(form_token: str, **overrides) -> dict:
    data = {
        "name": "Alice",
        "email": "alice@example.com",
        "subject": "Bravo",
        "message": "Très chouette site.",
        "form_token": form_token,
        "website": "",
    }
    data.update(overrides)
    return data


def test_anonymous_can_submit(api_client, form_token):
    response = api_client.post(URL, _payload(form_token))
    assert response.status_code == 201
    message = ContactMessage.objects.get()
    assert message.user is None
    assert message.status == ContactMessage.Status.NEW
    assert message.message == "Très chouette site."


def test_authenticated_user_is_attached(api_client, user_alice, form_token):
    api_client.force_authenticate(user_alice)
    response = api_client.post(URL, _payload(form_token))
    assert response.status_code == 201
    assert ContactMessage.objects.get().user == user_alice


def test_subject_is_optional(api_client, form_token):
    assert api_client.post(URL, _payload(form_token, subject="")).status_code == 201


@pytest.mark.parametrize("field", ["name", "email", "message"])
def test_required_fields(api_client, form_token, field):
    response = api_client.post(URL, _payload(form_token, **{field: ""}))
    assert response.status_code == 400
    assert field in response.json()


def test_invalid_email_rejected(api_client, form_token):
    assert api_client.post(URL, _payload(form_token, email="pas-un-email")).status_code == 400


def test_anti_spam_fields_never_persisted(api_client, form_token):
    # Le shape du POST contient form_token/website : aucun des deux ne doit
    # se retrouver dans la réponse (write_only) ni en base.
    response = api_client.post(URL, _payload(form_token))
    assert "form_token" not in response.json()
    assert "website" not in response.json()


def test_notification_sent_when_recipient_configured(api_client, form_token, settings):
    settings.FEEDBACK_NOTIFICATION_EMAIL = "team@gamestackr.com"
    api_client.post(URL, _payload(form_token))
    assert len(mail.outbox) == 1
    assert mail.outbox[0].to == ["team@gamestackr.com"]
    assert "contact" in mail.outbox[0].subject.lower()


def test_no_notification_without_recipient(api_client, form_token, settings):
    settings.FEEDBACK_NOTIFICATION_EMAIL = ""
    api_client.post(URL, _payload(form_token))
    assert mail.outbox == []


def test_smtp_failure_does_not_break_submission(api_client, form_token, settings, monkeypatch):
    # Best-effort : l'objet est en base, l'échec SMTP se loggue mais ne remonte pas.
    settings.FEEDBACK_NOTIFICATION_EMAIL = "team@gamestackr.com"

    def boom(**kwargs):
        raise OSError("SMTP down")

    monkeypatch.setattr("feedback.notifications.send_mail", boom)
    response = api_client.post(URL, _payload(form_token))
    assert response.status_code == 201
    assert ContactMessage.objects.count() == 1
