---
name: project-feedback-feature
description: Cadrage archi de la feature feedback (page contact publique + signalements game/studio/video) web+mobile, juin 2026
metadata:
  type: project
---

Feature "feedback" : page `/contact` publique + boutons "Signaler une erreur" (game/studio detail) + "Signaler la vidéo" (page vidéo), web ET mobile. Décisions produit validées par l'utilisateur (cedric), à ne pas remettre en cause.

**Why:** centraliser contact + reports modérables en admin Django, ouverts aux anonymes (AllowAny), anti-spam honeypot + time-trap + throttling DRF (pas de captcha externe). FK user/Game/Company/Video nullables.

**How to apply (côté frontend/packages):**
- Nouveaux hooks mutations dans `packages/api-client/src/hooks/feedback.ts` via `createFeedbackHooks(deps)`, agrégé dans `hooks/index.ts`. Mutations only (POST), pas de query (sauf GET token time-trap → hook `useFeedbackToken`).
- Mettre à jour le contrat : `apps/web/src/tests/lib/apiHooksContract.test.ts` (EXPECTED_HOOKS + compte 63→N) ET `apps/mobile/__tests__/apiHooksContract.test.ts`.
- Labels de catégories de report (enums OpenAPI) → `packages/utils/src/feedbackLabels.ts` (même pattern que `gameLabels.ts`), exportés depuis `utils/src/index.ts`.
- `CONTACT_PATH = "/contact"` → `packages/constants/src/index.ts` (à côté de LEGAL_PATHS). Mobile linke vers `canonicalUrl(CONTACT_PATH)`.
- Gate CI `api-types-drift` : après serializers feedback → `make gen-types` + commit `packages/api-types/src/openapi.ts`.

Backend cadré par `api-architect` (app Django `feedback`, endpoints `POST /v1/feedback/contact/`, `POST /v1/feedback/reports/`, `GET /v1/feedback/token/`).
