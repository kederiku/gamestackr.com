"""Tests admin feedback : lecture seule du contenu, actions de masse."""

import pytest
from django.urls import reverse
from feedback.models import ContactMessage, Report

pytestmark = pytest.mark.django_db


@pytest.fixture
def contact_message(db):
    return ContactMessage.objects.create(name="Alice", email="alice@example.com", message="Hello")


@pytest.fixture
def report(game):
    return Report.objects.create(game=game, category=Report.Category.INCORRECT_INFO)


def test_contact_changelist_loads(admin_client, contact_message):
    url = reverse("admin:feedback_contactmessage_changelist")
    assert admin_client.get(url).status_code == 200


def test_report_changelist_loads(admin_client, report):
    url = reverse("admin:feedback_report_changelist")
    assert admin_client.get(url).status_code == 200


def test_manual_add_disabled(admin_client):
    # Les objets naissent via l'API publique uniquement.
    assert admin_client.get(reverse("admin:feedback_contactmessage_add")).status_code == 403
    assert admin_client.get(reverse("admin:feedback_report_add")).status_code == 403


def test_mark_resolved_action(admin_client, contact_message):
    url = reverse("admin:feedback_contactmessage_changelist")
    admin_client.post(url, {"action": "mark_resolved", "_selected_action": [contact_message.pk]})
    contact_message.refresh_from_db()
    assert contact_message.status == ContactMessage.Status.RESOLVED


def test_mark_fixed_action(admin_client, report):
    url = reverse("admin:feedback_report_changelist")
    admin_client.post(url, {"action": "mark_fixed", "_selected_action": [report.pk]})
    report.refresh_from_db()
    assert report.status == Report.Status.FIXED
