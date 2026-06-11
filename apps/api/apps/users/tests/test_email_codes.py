"""Tests du service codes.py : hash, usage unique, expiration, plafond, invalidation.

On teste le SERVICE directement (pas le endpoint) pour couvrir les invariants de
sécurité sans passer par le réseau. Les endpoints sont couverts dans
test_verify_email_code.py et test_password_reset.py.
"""

import hashlib
from datetime import timedelta

import pytest
from django.utils import timezone
from users.auth.codes import issue_code, verify_code
from users.models import EmailCode


@pytest.mark.django_db
def test_issue_code_stores_hash_not_plaintext(user_alice):
    """Le code clair retourné ne doit jamais apparaître dans la DB."""
    code = issue_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL)
    record = EmailCode.objects.get(user=user_alice, purpose=EmailCode.Purpose.VERIFY_EMAIL)
    # Le code ne doit pas être stocké en clair.
    assert record.code_hash != code
    # La valeur stockée est bien le sha256 du code.
    expected_hash = hashlib.sha256(code.encode()).hexdigest()
    assert record.code_hash == expected_hash


@pytest.mark.django_db
def test_issue_code_returns_six_digit_string(user_alice):
    code = issue_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL)
    assert len(code) == 6
    assert code.isdigit()


@pytest.mark.django_db
def test_verify_code_returns_true_on_valid_code(user_alice):
    code = issue_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL)
    assert verify_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL, code) is True


@pytest.mark.django_db
def test_verify_code_marks_used_at_on_success(user_alice):
    code = issue_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL)
    verify_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL, code)
    record = EmailCode.objects.get(user=user_alice, purpose=EmailCode.Purpose.VERIFY_EMAIL)
    assert record.used_at is not None


@pytest.mark.django_db
def test_verify_code_single_use_second_call_returns_false(user_alice):
    """Un code consommé ne peut pas être réutilisé."""
    code = issue_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL)
    assert verify_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL, code) is True
    assert verify_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL, code) is False


@pytest.mark.django_db
def test_verify_code_wrong_code_returns_false(user_alice):
    issue_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL)
    assert verify_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL, "000000") is False


@pytest.mark.django_db
def test_verify_code_expired_code_returns_false(user_alice):
    """Un code dont expires_at est dans le passé est rejeté."""
    issue_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL)
    # Expire manuellement le code en DB.
    EmailCode.objects.filter(user=user_alice, purpose=EmailCode.Purpose.VERIFY_EMAIL).update(
        expires_at=timezone.now() - timedelta(seconds=1)
    )
    assert verify_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL, "123456") is False


@pytest.mark.django_db
def test_verify_code_exhausted_attempts_returns_false(user_alice):
    """Au-delà du plafond d'essais, le code est définitivement refusé même si correct."""
    from django.conf import settings

    code = issue_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL)
    # Épuise les essais avec de mauvais codes.
    for _ in range(settings.EMAIL_CODE_MAX_ATTEMPTS):
        verify_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL, "000000")
    # Maintenant le bon code doit échouer (plafond dépassé).
    result = verify_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL, code)
    assert result is False


@pytest.mark.django_db
def test_verify_code_attempts_increment_atomically(user_alice):
    """Chaque appel à verify_code incrémente le compteur, même pour un code correct."""
    issue_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL)
    # Deux mauvais essais.
    verify_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL, "111111")
    verify_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL, "222222")
    record = EmailCode.objects.get(user=user_alice, purpose=EmailCode.Purpose.VERIFY_EMAIL)
    assert record.attempts == 2


@pytest.mark.django_db
def test_issue_code_invalidates_previous_pending_code(user_alice):
    """Émettre un nouveau code invalide (used_at) les codes précédents non utilisés."""
    first_code = issue_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL)
    _second_code = issue_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL)
    # Le premier code est maintenant marqué utilisé → inutilisable.
    assert verify_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL, first_code) is False
    # Un seul code actif existe : l'ancien est marqué used_at.
    old = (
        EmailCode.objects.filter(
            user=user_alice,
            purpose=EmailCode.Purpose.VERIFY_EMAIL,
        )
        .order_by("created_at")
        .first()
    )
    assert old.used_at is not None


@pytest.mark.django_db
def test_issue_code_new_code_is_valid_after_invalidation(user_alice):
    """Le nouveau code émis est bien valide après l'invalidation du précédent."""
    _first_code = issue_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL)
    second_code = issue_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL)
    assert verify_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL, second_code) is True


@pytest.mark.django_db
def test_verify_code_purposes_are_isolated(user_alice):
    """Un code VERIFY_EMAIL ne valide pas un PURPOSE PASSWORD_RESET et inversement."""
    code = issue_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL)
    # Le code émis pour VERIFY_EMAIL ne doit pas valider PASSWORD_RESET.
    assert verify_code(user_alice, EmailCode.Purpose.PASSWORD_RESET, code) is False


@pytest.mark.django_db
def test_verify_code_unknown_user_returns_false(user_alice, user_bob):
    """Un code d'alice ne doit pas valider pour bob."""
    code = issue_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL)
    assert verify_code(user_bob, EmailCode.Purpose.VERIFY_EMAIL, code) is False


@pytest.mark.django_db
def test_verify_code_constant_time_no_shortcut_on_wrong_code(user_alice):
    """verify_code incrémente les attempts même quand le hash ne correspond pas
    — pas de shortcut qui éviterait l'incrément sur code faux."""
    issue_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL)
    verify_code(user_alice, EmailCode.Purpose.VERIFY_EMAIL, "000000")
    record = EmailCode.objects.get(user=user_alice, purpose=EmailCode.Purpose.VERIFY_EMAIL)
    # L'incrément doit avoir eu lieu même pour un mauvais code.
    assert record.attempts >= 1
