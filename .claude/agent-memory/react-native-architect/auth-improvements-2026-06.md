---
name: auth-improvements-2026-06
description: Cadrage mobile (2026-06-11) du chantier auth — code 6 chiffres (verif email + reset mdp), changement mdp, 2FA TOTP, login 2 temps avec jeton pending
metadata:
  type: project
---

Chantier `feat/auth-improvements` (branché sur main, sans la PR #70). Cadrage mobile fait le 2026-06-11.

**Décisions produit (verrouillées, ne pas rediscuter) :**
- Verif compte par LIEN signé → REMPLACÉE par code 6 chiffres saisi dans l'UI (web+mobile). Le `useVerifyEmail({ token })` actuel et la route web `/verifier-email?token=` disparaissent au profit de `{ email, code }`.
- Mot de passe oublié : email → code 6 chiffres → code + nouveau mdp.
- Changement mdp connecté : exige le mdp actuel.
- 2FA TOTP optionnelle (RFC 6238) + recovery codes one-shot. Pas de 2FA email/SMS.
- Login avec 2FA active = 2 temps : username/password → jeton "2FA pending" éphémère (TTL ~5min) → code TOTP/recovery + pending → tokens définitifs. Doit marcher cookie (web) ET Bearer (mobile, /v1/auth/token/).

**État repo au cadrage :**
- AuthAdapter mobile (`apps/mobile/src/api/queries.ts`) : `login` fait POST /v1/auth/token/ en UNE étape. Le 2FA impose de scinder en login étape 1 (peut renvoyer un challenge pending) + login étape 2.
- `react-native-svg@15.15.3` déjà présent → QR TOTP faisable SANS nouveau module natif (via `react-native-qrcode-svg` JS-only, à confirmer côté `expo-specialist`). Pas de `expo-clipboard` → à ajouter pour copier secret/recovery codes (config plugin EAS).
- Modale = `Modal` RN natif (pattern ReportModal/CoverLightbox), pas de route Expo Router modal dans ce repo.
- Contrat hooks : `apiHooksContract.test.ts` (mobile) verrouille que `api` = TOUTE la factory `createApiHooks`. Donc tout nouveau hook ajouté à une sous-factory api-client est auto-exposé côté mobile, rien à recâbler dans `queries.ts`.
- `useAuthStore` (zustand, `src/auth/store.ts`) porte status/user/sessionExpired ; tokens en SecureStore via `src/auth/storage.ts` (clés access/refresh). Reset/change mdp réussi → backend blackliste les refresh → mobile doit re-login (l'app bascule anonyme au prochain 401).

**Why:** itération sécurité OWASP ASVS, web+mobile dans la même PR, hooks mutualisés via `packages/api-client`.
**How to apply:** quand on implémente, ne pas créer de store de token parallèle ; étendre l'AuthAdapter + `createAuthHooks`. Voir [[mobile-modal-mutation-patterns]].
