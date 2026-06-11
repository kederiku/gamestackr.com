---
name: project-auth-improvements
description: Cadrage archi frontend web + packages de la refonte auth (codes email 6 chiffres, reset mdp, change mdp, 2FA TOTP, login 2 étapes) — branche feat/auth-improvements, juin 2026
metadata:
  type: project
---

Refonte auth web + mobile sur branche `feat/auth-improvements` (basée sur main ; PR #70 contact/signalements PAS dedans). Décisions produit validées par cedric, à ne pas remettre en cause. Backend cadré par `api-architect` (Django + SimpleJWT + token_blacklist déjà installé).

**Why:** remplacer la vérification par lien par un code 6 chiffres saisi dans l'UI ; ajouter reset mdp (code email), change mdp connecté, 2FA TOTP optionnelle (QR + recovery codes). Normes OWASP ASVS (codes hashés CSPRNG, TTL court, usage unique, anti-énumération 200, invalidation sessions sur reset/change mdp).

**How to apply (frontend/packages) :**
- **Contrat login = breaking change central** : `AuthAdapter.login` retourne aujourd'hui `{ user }` et `useLogin.onSuccess` écrit le cache `me` immédiatement (`packages/api-client/src/hooks/auth.ts:35`). Avec 2FA, le POST login peut répondre "2FA requise" (jeton pending éphémère, AUCUN cookie/token posé). Faire que `login` retourne une union discriminée `{ status: "authenticated", user } | { status: "2fa_required", pendingToken }`. `useLogin.onSuccess` ne setQueryData `me` QUE sur `authenticated`. Étape 2 = nouvelle mutation `useLogin2fa({ pendingToken, code })` → `{ user }`. Vaut pour login cookie (web) ET Bearer (mobile) + /v1/auth/token/.
- **Vérification post-inscription** : la page `/verifier-email` (landing tokenisée par lien) DISPARAÎT au profit d'un écran de saisie de code. Garder la route en redirect/landing legacy le temps que les anciens liens en circulation expirent (TTL court), sinon supprimer. `useVerifyEmail` passe de `{ token }` à `{ email, code }`. `useResendVerification` reste (renvoie un code).
- **Pas de lib QR installée** (vérifié juin 2026 : aucun qrcode/otplib dans tout le repo). Recommandation : `qrcode` (génère un data-URL SVG/PNG, ~quelques ko, zéro dépendance DOM, lazy-loadable) côté web ; mobile = `react-native-qrcode-svg`. Le secret/otpauth URI vient du backend. NE PAS calculer le TOTP côté client.
- **Hooks à ajouter dans api-client** (sous-factories) : `auth.ts` → `useLogin2fa`, `useRequestPasswordReset`, `useConfirmPasswordReset` ; `account.ts` (ou nouveau `security.ts`) → `useChangePassword`, `useTotpSetup`, `useTotpConfirm`, `useTotpDisable`, `useRegenerateRecoveryCodes`, + query `useTotpStatus` si le flag n'est pas déjà sur `User`. Mettre à jour `apps/web/src/tests/lib/apiHooksContract.test.ts` (EXPECTED_HOOKS + le compte 63→N). Le contrat MOBILE (`apps/mobile/__tests__/apiHooksContract.test.ts`) dérive de la factory → AUCUN edit.
- **Constantes** → `@gamestackr/constants` : `VERIFICATION_CODE_LENGTH = 6`, `RESEND_CODE_COOLDOWN_MS` (cooldown UI du renvoi, à aligner sur le throttle backend). Le TTL réel des codes reste serveur (jamais en clair côté client).
- **State** : tout en `useState` + `useMutation` (forms simples 1-3 champs, pattern login.tsx). PAS de Zustand (rien de cross-route durable). Le pendingToken 2FA login vit en `useState` de la route login (éphémère, ne pas persister). Recovery codes affichés UNE fois = `useState` local, jamais en cache/storage.
- **Indicateur force mdp** : helper pur `passwordStrength()` → `packages/utils/` (réutilisable mobile). Heuristique simple (longueur + variété), pas de lib (zxcvbn = ~400ko, exclu).
- **Erreurs structurées** : `ApiError.body` (DRF `{detail}` ou `{field:[msg]}`) déjà extrait par `notify.error`. Pour code expiré/invalide/essais épuisés, lire un champ d'erreur stable du backend (à figer avec api-architect) plutôt que de parser le message FR.

Skills d'impl : `react-query` (hooks) → `new-route-web` (routes reset + verify-code) → `new-component-web` (sections 2FA settings, OtpInput) → `framer-motion` (transitions étapes) → `accessibility-auditor` (OtpInput, modales recovery codes) → `seo` (noindex) → `test-writer`.
