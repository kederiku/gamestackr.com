"""L'admin des documents légaux est réservé aux superusers."""

from django.test import Client
from django.urls import reverse


def test_superuser_can_open_legal_changelist(superuser):
    client = Client()
    client.force_login(superuser)
    response = client.get(reverse("admin:legal_legaldocument_changelist"))
    assert response.status_code == 200


def test_staff_non_superuser_is_forbidden(staff_user):
    client = Client()
    client.force_login(staff_user)
    response = client.get(reverse("admin:legal_legaldocument_changelist"))
    assert response.status_code == 403


def test_variable_changelist_is_superuser_only(superuser, staff_user):
    su = Client()
    su.force_login(superuser)
    assert su.get(reverse("admin:legal_legalvariable_changelist")).status_code == 200

    staff = Client()
    staff.force_login(staff_user)
    assert staff.get(reverse("admin:legal_legalvariable_changelist")).status_code == 403
