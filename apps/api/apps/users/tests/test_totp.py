"""Tests du service TOTP et des endpoints 2FA setup/confirm/disable/recovery.

Endpoints couverts :
- POST /v1/auth/2fa/setup/
- POST /v1/auth/2fa/confirm/
- POST /v1/auth/2fa/disable/
- POST /v1/auth/2fa/recovery-codes/regenerate/

Service couvert directement :
- generate_device, verify_totp (fenêtre ±1, anti-replay), generate_recovery_codes,
  use_recovery_code, confirmed_device_for.
"""

import time

import pyotp
import pytest
from django.contrib.auth import get_user_model
from users.auth.totp_service import (
    TOTP_STEP_SECONDS,
    confirmed_device_for,
    decrypt_secret,
    generate_device,
    generate_recovery_codes,
    use_recovery_code,
    verify_totp,
)
from users.models import RecoveryCode, TOTPDevice

User = get_user_model()


def _setup_confirmed_totp(user):
    """Helper : crée un device TOTP confirmé et retourne (device, secret, recovery_codes).

    On confirme le device directement en DB (sans consommer de step TOTP via
    verify_totp), de façon à laisser tous les codes de la fenêtre ±1 disponibles
    pour les tests qui suivent (disable, regenerate, etc.).
    """
    from django.utils import timezone

    device, secret = generate_device(user)
    device.confirmed = True
    device.confirmed_at = timezone.now()
    device.save(update_fields=("confirmed", "confirmed_at"))
    codes = generate_recovery_codes(device)
    return device, secret, codes


# ─── Service : generate_device ──────────────────────────────────────────────


@pytest.mark.django_db
def test_generate_device_creates_unconfirmed_device(user_alice):
    device, _secret = generate_device(user_alice)
    assert device.confirmed is False
    assert device.user == user_alice


@pytest.mark.django_db
def test_generate_device_secret_is_encrypted_in_db(user_alice):
    _device, secret = generate_device(user_alice)
    record = TOTPDevice.objects.get(user=user_alice)
    # Le secret clair ne doit pas être stocké verbatim.
    assert record.secret_encrypted != secret
    # Mais doit être récupérable via decrypt.
    assert decrypt_secret(record.secret_encrypted) == secret


@pytest.mark.django_db
def test_generate_device_replaces_previous_unconfirmed(user_alice):
    device1, _s1 = generate_device(user_alice)
    _device2, _s2 = generate_device(user_alice)
    assert not TOTPDevice.objects.filter(pk=device1.pk).exists()
    assert TOTPDevice.objects.filter(user=user_alice, confirmed=False).count() == 1


@pytest.mark.django_db
def test_2fa_setup_endpoint_returns_409_when_confirmed_device_exists(api_client, user_alice):
    """generate_device ne peut pas créer un second device (OneToOne) : la vue protège
    en renvoyant 409 si un device confirmé est déjà actif."""
    # Activer 2FA.
    api_client.force_authenticate(user=user_alice)
    setup = api_client.post("/v1/auth/2fa/setup/", format="json")
    secret = setup.json()["secret"]
    code = pyotp.TOTP(secret).now()
    api_client.post("/v1/auth/2fa/confirm/", {"code": code, "password": "pw"}, format="json")

    # Un second setup doit retourner 409.
    response = api_client.post("/v1/auth/2fa/setup/", format="json")
    assert response.status_code == 409


# ─── Service : verify_totp ──────────────────────────────────────────────────


@pytest.mark.django_db
def test_verify_totp_accepts_current_step(user_alice):
    device, secret = generate_device(user_alice)
    totp = pyotp.TOTP(secret)
    assert verify_totp(device, totp.now()) is True


@pytest.mark.django_db
def test_verify_totp_accepts_previous_step(user_alice):
    """Tolérance de fenêtre : le step N-1 est accepté."""
    device, secret = generate_device(user_alice)
    totp = pyotp.TOTP(secret)
    now = int(time.time())
    prev_step = (now // TOTP_STEP_SECONDS - 1) * TOTP_STEP_SECONDS
    code_n_minus_1 = totp.at(prev_step)
    assert verify_totp(device, code_n_minus_1) is True


@pytest.mark.django_db
def test_verify_totp_accepts_next_step(user_alice):
    """Tolérance de fenêtre : le step N+1 est accepté."""
    device, secret = generate_device(user_alice)
    totp = pyotp.TOTP(secret)
    now = int(time.time())
    next_step = (now // TOTP_STEP_SECONDS + 1) * TOTP_STEP_SECONDS
    code_n_plus_1 = totp.at(next_step)
    assert verify_totp(device, code_n_plus_1) is True


@pytest.mark.django_db
def test_verify_totp_rejects_wrong_code(user_alice):
    device, _secret = generate_device(user_alice)
    assert verify_totp(device, "000000") is False


@pytest.mark.django_db
def test_verify_totp_anti_replay_same_code_rejected_twice(user_alice):
    device, secret = generate_device(user_alice)
    totp = pyotp.TOTP(secret)
    code = totp.now()
    assert verify_totp(device, code) is True
    assert verify_totp(device, code) is False


@pytest.mark.django_db
def test_verify_totp_anti_replay_older_step_rejected_after_newer(user_alice):
    """Après avoir accepté le step N, le step N-1 est refusé (anti-replay strict)."""
    device, secret = generate_device(user_alice)
    totp = pyotp.TOTP(secret)
    now = int(time.time())
    current_step = now // TOTP_STEP_SECONDS
    prev_step = current_step - 1

    code_current = totp.at(current_step * TOTP_STEP_SECONDS)
    code_prev = totp.at(prev_step * TOTP_STEP_SECONDS)

    # Accepter d'abord le step courant.
    assert verify_totp(device, code_current) is True
    # Tenter le step précédent (plus vieux) → rejeté.
    assert verify_totp(device, code_prev) is False


@pytest.mark.django_db
def test_verify_totp_rejects_non_numeric_code(user_alice):
    device, _secret = generate_device(user_alice)
    assert verify_totp(device, "abcdef") is False


@pytest.mark.django_db
def test_verify_totp_rejects_short_code(user_alice):
    device, _secret = generate_device(user_alice)
    assert verify_totp(device, "12345") is False


# ─── Service : recovery codes ────────────────────────────────────────────────


@pytest.mark.django_db
def test_generate_recovery_codes_creates_ten_codes(user_alice):
    device, _secret = generate_device(user_alice)
    codes = generate_recovery_codes(device)
    assert len(codes) == 10
    assert RecoveryCode.objects.filter(device=device).count() == 10


@pytest.mark.django_db
def test_generate_recovery_codes_replaces_previous_batch(user_alice):
    device, _secret = generate_device(user_alice)
    generate_recovery_codes(device)
    generate_recovery_codes(device)
    assert RecoveryCode.objects.filter(device=device).count() == 10


@pytest.mark.django_db
def test_use_recovery_code_accepts_valid_code(user_alice):
    device, _secret = generate_device(user_alice)
    codes = generate_recovery_codes(device)
    assert use_recovery_code(device, codes[0]) is True


@pytest.mark.django_db
def test_use_recovery_code_marks_used_at(user_alice):
    device, _secret = generate_device(user_alice)
    codes = generate_recovery_codes(device)
    use_recovery_code(device, codes[0])
    assert RecoveryCode.objects.filter(device=device, used_at__isnull=False).count() == 1


@pytest.mark.django_db
def test_use_recovery_code_single_use(user_alice):
    device, _secret = generate_device(user_alice)
    codes = generate_recovery_codes(device)
    assert use_recovery_code(device, codes[0]) is True
    assert use_recovery_code(device, codes[0]) is False


@pytest.mark.django_db
def test_use_recovery_code_rejects_wrong_code(user_alice):
    device, _secret = generate_device(user_alice)
    _codes = generate_recovery_codes(device)
    assert use_recovery_code(device, "00000-00000") is False


@pytest.mark.django_db
def test_use_recovery_code_accepts_with_dashes_normalized(user_alice):
    """Les codes peuvent être soumis avec ou sans tirets."""
    device, _secret = generate_device(user_alice)
    codes = generate_recovery_codes(device)
    # codes[0] = "xxxx-yyyy-zzzz-wwww" ; on le soumet sans tiret.
    raw = codes[0].replace("-", "")
    assert use_recovery_code(device, raw) is True


@pytest.mark.django_db
def test_recovery_codes_have_64_bits_entropy(user_alice):
    # 16 hex (hors tirets) = 64 bits — robustesse au brute-force d'un code de
    # secours (le throttle ne couvre pas un attaquant distribué).
    device, _secret = generate_device(user_alice)
    codes = generate_recovery_codes(device)
    for code in codes:
        assert len(code.replace("-", "")) == 16


@pytest.mark.django_db
def test_verify_totp_degrades_gracefully_on_undecryptable_secret(user_alice):
    # Secret illisible (clé Fernet rotée) → second facteur invalide, pas de 500.
    device, _secret = generate_device(user_alice)
    device.secret_encrypted = "not-a-valid-fernet-token"
    device.save(update_fields=("secret_encrypted",))
    assert verify_totp(device, "123456") is False


# ─── Endpoint : POST /v1/auth/2fa/setup/ ────────────────────────────────────


@pytest.mark.django_db
def test_2fa_setup_returns_secret_and_qr(api_client, user_alice):
    api_client.force_authenticate(user=user_alice)
    response = api_client.post("/v1/auth/2fa/setup/", format="json")
    assert response.status_code == 200
    body = response.json()
    assert "secret" in body
    assert "provisioning_uri" in body
    assert "qr_png" in body


@pytest.mark.django_db
def test_2fa_setup_requires_authentication(api_client):
    response = api_client.post("/v1/auth/2fa/setup/", format="json")
    assert response.status_code == 401


@pytest.mark.django_db
def test_2fa_setup_returns_409_if_already_active(api_client, user_alice):
    _device, _secret, _codes = _setup_confirmed_totp(user_alice)
    api_client.force_authenticate(user=user_alice)
    response = api_client.post("/v1/auth/2fa/setup/", format="json")
    assert response.status_code == 409


# ─── Endpoint : POST /v1/auth/2fa/confirm/ ──────────────────────────────────


@pytest.mark.django_db
def test_2fa_confirm_activates_device_and_returns_recovery_codes(api_client, user_alice):
    api_client.force_authenticate(user=user_alice)
    setup = api_client.post("/v1/auth/2fa/setup/", format="json")
    secret = setup.json()["secret"]
    code = pyotp.TOTP(secret).now()

    response = api_client.post(
        "/v1/auth/2fa/confirm/", {"code": code, "password": "pw"}, format="json"
    )
    assert response.status_code == 200
    body = response.json()
    assert "recovery_codes" in body
    assert len(body["recovery_codes"]) == 10

    user_alice.refresh_from_db()
    device = confirmed_device_for(user_alice)
    assert device is not None
    assert device.confirmed is True


@pytest.mark.django_db
def test_2fa_confirm_wrong_code_returns_400(api_client, user_alice):
    api_client.force_authenticate(user=user_alice)
    api_client.post("/v1/auth/2fa/setup/", format="json")
    response = api_client.post(
        "/v1/auth/2fa/confirm/", {"code": "000000", "password": "pw"}, format="json"
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_2fa_confirm_wrong_password_returns_400_anti_lockout(api_client, user_alice):
    # Réauthentification : une session volée ne doit pas pouvoir activer la 2FA
    # (sinon l'attaquant verrouille le compte du propriétaire légitime).
    api_client.force_authenticate(user=user_alice)
    setup = api_client.post("/v1/auth/2fa/setup/", format="json")
    code = pyotp.TOTP(setup.json()["secret"]).now()
    response = api_client.post(
        "/v1/auth/2fa/confirm/", {"code": code, "password": "wrong"}, format="json"
    )
    assert response.status_code == 400
    assert confirmed_device_for(user_alice) is None


@pytest.mark.django_db
def test_2fa_confirm_no_pending_device_returns_400(api_client, user_alice):
    """Aucun device en attente → 400."""
    api_client.force_authenticate(user=user_alice)
    response = api_client.post(
        "/v1/auth/2fa/confirm/", {"code": "123456", "password": "pw"}, format="json"
    )
    assert response.status_code == 400


# ─── Endpoint : POST /v1/auth/2fa/disable/ ──────────────────────────────────


@pytest.mark.django_db
def test_2fa_disable_removes_device(api_client, user_alice):
    _device, secret, _codes = _setup_confirmed_totp(user_alice)
    api_client.force_authenticate(user=user_alice)
    code = pyotp.TOTP(secret).now()
    response = api_client.post(
        "/v1/auth/2fa/disable/", {"password": "pw", "code": code}, format="json"
    )
    assert response.status_code == 200
    assert not TOTPDevice.objects.filter(user=user_alice).exists()


@pytest.mark.django_db
def test_2fa_disable_wrong_password_returns_400(api_client, user_alice):
    _device, secret, _codes = _setup_confirmed_totp(user_alice)
    api_client.force_authenticate(user=user_alice)
    code = pyotp.TOTP(secret).now()
    response = api_client.post(
        "/v1/auth/2fa/disable/", {"password": "wrongpassword", "code": code}, format="json"
    )
    assert response.status_code == 400
    assert TOTPDevice.objects.filter(user=user_alice).exists()


@pytest.mark.django_db
def test_2fa_disable_wrong_code_returns_400(api_client, user_alice):
    _device, _secret, _codes = _setup_confirmed_totp(user_alice)
    api_client.force_authenticate(user=user_alice)
    response = api_client.post(
        "/v1/auth/2fa/disable/", {"password": "pw", "code": "000000"}, format="json"
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_2fa_disable_anti_downgrade_session_alone_insufficient(api_client, user_alice):
    """Une session valide sans mot de passe ne suffit pas à désactiver la 2FA."""
    _device, _secret, _codes = _setup_confirmed_totp(user_alice)
    api_client.force_authenticate(user=user_alice)
    # Envoie uniquement le mot de passe sans code : le serializer exige code OU recovery_code.
    response = api_client.post("/v1/auth/2fa/disable/", {"password": "pw"}, format="json")
    assert response.status_code == 400


@pytest.mark.django_db
def test_2fa_disable_no_active_2fa_returns_400(api_client, user_alice):
    api_client.force_authenticate(user=user_alice)
    response = api_client.post(
        "/v1/auth/2fa/disable/", {"password": "pw", "code": "123456"}, format="json"
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_2fa_disable_with_recovery_code(api_client, user_alice):
    _device, _secret, recovery_codes = _setup_confirmed_totp(user_alice)
    api_client.force_authenticate(user=user_alice)
    response = api_client.post(
        "/v1/auth/2fa/disable/",
        {"password": "pw", "recovery_code": recovery_codes[0]},
        format="json",
    )
    assert response.status_code == 200
    assert not TOTPDevice.objects.filter(user=user_alice).exists()


# ─── Endpoint : POST /v1/auth/2fa/recovery-codes/regenerate/ ────────────────


@pytest.mark.django_db
def test_2fa_recovery_regenerate_returns_new_codes(api_client, user_alice):
    _device, secret, old_codes = _setup_confirmed_totp(user_alice)
    api_client.force_authenticate(user=user_alice)
    code = pyotp.TOTP(secret).now()
    response = api_client.post(
        "/v1/auth/2fa/recovery-codes/regenerate/",
        {"password": "pw", "code": code},
        format="json",
    )
    assert response.status_code == 200
    new_codes = response.json()["recovery_codes"]
    assert len(new_codes) == 10
    # Les nouveaux codes sont différents des anciens.
    assert set(new_codes) != set(old_codes)


@pytest.mark.django_db
def test_2fa_recovery_regenerate_old_codes_are_invalidated(api_client, user_alice):
    device, secret, old_codes = _setup_confirmed_totp(user_alice)
    api_client.force_authenticate(user=user_alice)
    code = pyotp.TOTP(secret).now()
    api_client.post(
        "/v1/auth/2fa/recovery-codes/regenerate/",
        {"password": "pw", "code": code},
        format="json",
    )
    # Recharger le device depuis la DB.
    device.refresh_from_db()
    # Aucun des anciens codes ne doit fonctionner.
    assert use_recovery_code(device, old_codes[0]) is False


@pytest.mark.django_db
def test_2fa_recovery_regenerate_wrong_password_returns_400(api_client, user_alice):
    _device, secret, _codes = _setup_confirmed_totp(user_alice)
    api_client.force_authenticate(user=user_alice)
    code = pyotp.TOTP(secret).now()
    response = api_client.post(
        "/v1/auth/2fa/recovery-codes/regenerate/",
        {"password": "wrong", "code": code},
        format="json",
    )
    assert response.status_code == 400
