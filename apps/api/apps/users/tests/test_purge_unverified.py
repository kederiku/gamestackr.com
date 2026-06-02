"""Tests de la commande `purge_unverified_accounts`."""

from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.utils import timezone

User = get_user_model()

pytestmark = pytest.mark.django_db


def _make_user(username, *, is_active, days_old, **extra):
    user = User.objects.create_user(
        username=username,
        email=f"{username}@example.com",
        password="pw",
        is_active=is_active,
        **extra,
    )
    # date_joined a un default=now (pas auto_now_add) → on le force via update.
    User.objects.filter(pk=user.pk).update(date_joined=timezone.now() - timedelta(days=days_old))
    return user


def test_purges_only_old_unverified_accounts():
    old_unverified = _make_user("oldghost", is_active=False, days_old=10)
    recent_unverified = _make_user("freshghost", is_active=False, days_old=1)
    active = _make_user("real", is_active=True, days_old=30)

    call_command("purge_unverified_accounts", "--days", "7")

    assert not User.objects.filter(pk=old_unverified.pk).exists()
    assert User.objects.filter(pk=recent_unverified.pk).exists()
    assert User.objects.filter(pk=active.pk).exists()


def test_dry_run_deletes_nothing():
    ghost = _make_user("ghost", is_active=False, days_old=30)
    call_command("purge_unverified_accounts", "--dry-run")
    assert User.objects.filter(pk=ghost.pk).exists()


def test_never_purges_staff_even_if_inactive():
    staff = _make_user("staffghost", is_active=False, days_old=30, is_staff=True)
    call_command("purge_unverified_accounts", "--days", "7")
    assert User.objects.filter(pk=staff.pk).exists()
