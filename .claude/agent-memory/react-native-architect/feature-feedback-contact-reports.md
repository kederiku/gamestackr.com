---
name: feature-feedback-contact-reports
description: Cadrage feature feedback (page contact + signalements game/studio/vidéo) web+mobile, app Django feedback
metadata:
  type: project
---

Feature cadrée le 2026-06-11 (décisions produit validées par l'utilisateur). App Django "feedback" : `ContactMessage` + `Report` (FKs nullables vers Game/Company/Video, pas de GenericForeignKey). Endpoints `POST /v1/feedback/contact/` et `POST /v1/feedback/reports/`, `AllowAny`, throttles scopés stricts. Anti-spam : honeypot + time-trap (token `TimestampSigner` émis par un GET, âge min ~3s, TTL ~1h) + throttling DRF — PAS de captcha. FK user nullable, email signaleur optionnel.

**Why:** permettre aux visiteurs (même anonymes) de signaler erreurs de fiches et vidéos mortes, et de contacter l'équipe ; traitement dans l'admin Django + email de notif admin.

**How to apply:** côté mobile (greenfield — rien n'existe encore dans packages/ pour report/contact) :
- Hooks `useSubmitContact`, `useSubmitReport`, `useFeedbackToken` → à créer dans `packages/api-client/src/hooks/feedback.ts` (`createFeedbackHooks`), agrégés dans `hooks/index.ts`. MAJ des DEUX contrats `apiHooksContract.test.ts` (web + mobile).
- Catégories de report + labels FR → `packages/utils/src/feedbackLabels.ts` (typés sur enum OpenAPI `ReportCategory`) ; types via `@gamestackr/api-types`.
- `CONTACT_PATH` → `packages/constants` (n'existe pas encore).
- Honeypot mobile : un bot ne soumet pas via l'app native → honeypot peu utile côté RN, mais on garde le champ pour la symétrie de payload (toujours envoyé vide). Le **time-trap suffit** côté mobile.
- UI RN : écran contact `app/(app)/contact.tsx` (lien depuis profile.tsx section "À propos") ; report = `Modal` natif RN (pattern CoverLightbox) accroché sur games/[slug], studios/[slug], et la page vidéo.

Coordonné avec `react-architect` (web) + `api-architect` (backend). Hooks/labels/constants mutualisés une seule fois. Pas encore de PR au 2026-06-11.
