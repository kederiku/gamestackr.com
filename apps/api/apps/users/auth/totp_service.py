"""Service TOTP (RFC 6238) : secret chiffré au repos, anti-replay, recovery codes.

- **Chiffrement du secret** : Fernet, clé dérivée de `TOTP_ENCRYPTION_KEY`
  (env dédiée) ou, à défaut, de `SECRET_KEY`. ⚠️ Sans clé dédiée, une rotation
  de SECRET_KEY rend tous les secrets TOTP illisibles (re-enrollment forcé) —
  documenté dans .env.example ; poser TOTP_ENCRYPTION_KEY en prod.
- **Anti-replay** : pour un code soumis on teste les steps {N-1, N, N+1}
  (tolérance d'horloge ±30 s) ; le step S qui matche doit être strictement
  supérieur à `device.last_used_step`, puis devient le nouveau plancher. Un
  même code ne peut donc jamais servir deux fois, y compris le code de
  confirmation initial.
- **Recovery codes** : 10 codes de 10 hex (40 bits), hashés sha256, usage
  unique, affichés UNE fois à la génération.
"""

import base64
import hashlib
import hmac
import secrets
import time
from io import BytesIO

import pyotp
import qrcode
import structlog
from django.conf import settings
from django.utils import timezone
from users.models import RecoveryCode, TOTPDevice

logger = structlog.get_logger(__name__)

TOTP_STEP_SECONDS = 30
TOTP_ISSUER = "Gamestackr"
RECOVERY_CODE_COUNT = 10


def _fernet():
    from cryptography.fernet import Fernet

    secret = settings.TOTP_ENCRYPTION_KEY or settings.SECRET_KEY
    key = base64.urlsafe_b64encode(hashlib.sha256(secret.encode()).digest())
    return Fernet(key)


def encrypt_secret(secret_b32: str) -> str:
    return _fernet().encrypt(secret_b32.encode()).decode()


def decrypt_secret(encrypted: str) -> str:
    return _fernet().decrypt(encrypted.encode()).decode()


def generate_device(user) -> tuple[TOTPDevice, str]:
    """(Re)crée le device NON confirmé de l'utilisateur et retourne le secret clair.

    Un setup relancé avant confirmation remplace le device en attente (nouveau
    secret). Un device confirmé existant doit être désactivé d'abord (409 côté vue).
    """
    secret = pyotp.random_base32()
    TOTPDevice.objects.filter(user=user, confirmed=False).delete()
    device = TOTPDevice.objects.create(user=user, secret_encrypted=encrypt_secret(secret))
    return device, secret


def provisioning_uri(user, secret_b32: str) -> str:
    return pyotp.totp.TOTP(secret_b32).provisioning_uri(
        name=user.email or user.username, issuer_name=TOTP_ISSUER
    )


def qr_png_data_url(uri: str) -> str:
    """PNG du QR encodé en data-URL — généré côté serveur pour éviter toute
    lib QR côté clients (web et mobile affichent une simple image)."""
    img = qrcode.make(uri, box_size=6, border=2)
    buffer = BytesIO()
    img.save(buffer, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode()


def verify_totp(device: TOTPDevice, code: str) -> bool:
    """Valide un code TOTP avec fenêtre ±1 step et anti-replay strict.

    Le claim du step est atomique (UPDATE conditionnel sur `last_used_step`) :
    deux soumissions concurrentes du même code n'en laissent passer qu'une.
    """
    from cryptography.fernet import InvalidToken

    code = (code or "").strip().replace(" ", "")
    if len(code) != 6 or not code.isdigit():
        return False
    try:
        secret = decrypt_secret(device.secret_encrypted)
    except InvalidToken:
        # Secret illisible (ex. TOTP_ENCRYPTION_KEY/SECRET_KEY rotée sans
        # re-enrollment) : on dégrade en « second facteur invalide » plutôt que
        # de renvoyer une 500 — l'utilisateur passe par ses codes de secours.
        logger.warning("totp_secret_undecryptable", user_id=device.user_id)
        return False
    totp = pyotp.TOTP(secret)
    now = int(time.time())
    current_step = now // TOTP_STEP_SECONDS
    matched_step = None
    for offset in (-1, 0, 1):
        step = current_step + offset
        expected = totp.at(step * TOTP_STEP_SECONDS)
        if hmac.compare_digest(expected, code):
            matched_step = step
            break
    if matched_step is None:
        return False
    # Anti-replay atomique : on ne gagne que si le step est strictement
    # au-dessus du plancher actuel (NULL = premier usage).
    from django.db.models import Q

    claimed = TOTPDevice.objects.filter(
        Q(last_used_step__isnull=True) | Q(last_used_step__lt=matched_step),
        pk=device.pk,
    ).update(last_used_step=matched_step)
    return claimed == 1


def generate_recovery_codes(device: TOTPDevice) -> list[str]:
    """(Re)génère le lot complet — l'ancien lot est invalidé (supprimé)."""
    RecoveryCode.objects.filter(device=device).delete()
    codes = []
    for _ in range(RECOVERY_CODE_COUNT):
        raw = secrets.token_hex(8)  # 16 hex → 64 bits
        codes.append(f"{raw[:4]}-{raw[4:8]}-{raw[8:12]}-{raw[12:]}")
        RecoveryCode.objects.create(
            device=device, code_hash=hashlib.sha256(raw.encode()).hexdigest()
        )
    return codes


def use_recovery_code(device: TOTPDevice, submitted: str) -> bool:
    """Consomme un code de récupération (usage unique, claim atomique)."""
    normalized = (submitted or "").strip().lower().replace("-", "")
    digest = hashlib.sha256(normalized.encode()).hexdigest()
    for record in RecoveryCode.objects.filter(device=device, used_at__isnull=True):
        if hmac.compare_digest(record.code_hash, digest):
            claimed = RecoveryCode.objects.filter(pk=record.pk, used_at__isnull=True).update(
                used_at=timezone.now()
            )
            return claimed == 1
    return False


def confirmed_device_for(user) -> TOTPDevice | None:
    return TOTPDevice.objects.filter(user=user, confirmed=True).first()
