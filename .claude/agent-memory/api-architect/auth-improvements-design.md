---
name: auth-improvements-design
description: Décision d'archi — refonte auth (codes email 6 chiffres, reset/change password, 2FA TOTP) sur branche feat/auth-improvements
metadata:
  type: project
---

Refonte auth cadrée le 2026-06-11 sur branche **feat/auth-improvements** (basée sur main, PR #70 contact/feedback PAS dedans). Web + mobile, hooks partagés via packages/api-client. Décisions produit validées en amont (ne pas remettre en cause).

**Why:** remplacer la vérification d'email par LIEN signé (sans état, `users/auth/email_verification.py` via `signing.dumps`) par un CODE 6 chiffres saisi dans l'UI ; ajouter reset password, change password, et 2FA TOTP optionnelle. Exigences OWASP ASVS non négociables (codes hashés CSPRNG TTL court usage unique anti-bruteforce, anti-énumération 200, invalidation sessions, TOTP anti-replay).

**How to apply:** quand on touche l'auth users, conventions actées dans ce design :
- **TOTP = `pyotp` (génération/validation) + `qrcode` (PNG QR optionnel) + `cryptography` (Fernet pour chiffrer le secret au repos), modèles maison.** PAS `django-otp` (modèle de device couplé au login Django session, pas SimpleJWT ; on a besoin d'un flow "2FA pending token" custom que django-otp ne fournit pas proprement). Ajouter les 3 deps à `pyproject.toml` + `uv.lock` + `requirements.txt` (o2switch n'a pas uv).
- **Modèle `EmailCode` GÉNÉRIQUE** avec `purpose` TextChoices (VERIFY_EMAIL / PASSWORD_RESET) — pas 2 modèles. Champs : user FK CASCADE, purpose, code_hash (sha256, jamais clair), expires_at, attempts (PositiveSmallInt), max 5 puis invalidation, used_at nullable, created_at. Index (user, purpose). Émettre un nouveau code invalide les précédents du même (user, purpose).
- **`TOTPDevice`** OneToOne user : secret_encrypted (Fernet, jamais re-affiché après confirm), confirmed bool, confirmed_at, last_used_counter (anti-replay step), created_at. **`RecoveryCode`** : FK device, code_hash, used_at nullable. Générés une fois, affichés une fois.
- **Login 2FA en 2 temps** : couple user/pass valide + 2FA active → N'ÉMET PAS de tokens, émet un **2FA pending token = `signing.dumps` salt dédié, TTL ~5min, payload {uid, purpose:"2fa"}** (même famille que email_verification, sans état). Endpoint de complétion POST {pending_token, code|recovery_code} → tokens définitifs. Doit marcher pour WebLoginView (cookies) ET TokenObtainPairView (mobile Bearer).
- **Invalidation sessions** = pattern existant `MeView.delete` (users/views.py ~88) : itérer `OutstandingToken.objects.filter(user=user)` → `BlacklistedToken.objects.get_or_create`. token_blacklist déjà installé. Web ré-émet ses cookies après change password (sinon il s'auto-déconnecte).
- **Endpoints** sous `/v1/auth/` (PAS `/v1/auth/web/` qui est web-only) car partagés mobile. Nouveau routeur `users/auth/urls.py` n'est inclus que pour le web ; mettre les nouveaux endpoints dans `users/urls.py` directement comme register/verify-email.
- **Validation force mdp** = `django.contrib.auth.password_validation.validate_password` (déjà utilisé dans RegisterSerializer.validate avec user transitoire pour UserAttributeSimilarityValidator). AUTH_PASSWORD_VALIDATORS configurés (base.py ~238).
- **Throttles** : nouveaux scopes dans `DEFAULT_THROTTLE_RATES` (base.py ~394). Pattern `throttle_scope` sur la vue + `Exempt*RateThrottle` lisent le scope. Codes : throttle sur demande ET vérification.
- **Compat transition** : `/v1/auth/verify-email/` (token lien) reste en place déprécié 1-2 cycles (mobile/web déployés l'appellent encore) ; nouveau `/v1/auth/verify-email/confirm/` (code). Comptes existants inactifs : `resend` envoie désormais un code.
- **Anti-énumération** : demande de code (verify ou reset) répond toujours 200 (pattern ResendVerificationView existant, users/auth/views.py ~99).

Voir [[gen-types-drift-gotchas]] — tout serializer/viewset exige `make gen-types` + commit `openapi.ts` (gate CI api-types-drift). Et [[feedback-app-design]] pour le pattern signing/throttle déjà acté.
