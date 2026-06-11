---
name: reference-web-patterns
description: Où trouver les patterns web canoniques de gamestackr/apps/web (modale, focus-trap, form, factory hooks, labels)
metadata:
  type: reference
---

Patterns canoniques à réutiliser (apps/web) — vérifiés juin 2026 :

- **Modale a11y** : `apps/web/src/components/ConfirmDialog.tsx` + hook `apps/web/src/lib/useFocusTrap.ts` (focus initial, Tab cyclique, ESC, restauration focus déclencheur, backdrop aria-hidden hors trap). Pas de lib externe (Radix/react-aria absents). `useScrollLock.ts` pour bloquer le scroll body.
- **Form + mutation** : `apps/web/src/routes/login.tsx` — `useState` par champ, `onChange` reset l'erreur mutation, `mutation.isError`/`isPending`, toast via `@/lib/toast` (`notify.success/error`). Pas de react-hook-form, pas de zod.
- **Factory hooks React Query** : `packages/api-client/src/hooks/*.ts`, chaque domaine = `createXxxHooks(deps)` (deps = `{ fetcher, auth }`), agrégé dans `hooks/index.ts`. Query keys centralisées dans `packages/api-client/src/queryKeys.ts` (source unique, partagée loaders SSR + hooks). Surface verrouillée par `apps/web/src/tests/lib/apiHooksContract.test.ts`.
- **Labels d'enums OpenAPI** : `packages/utils/src/gameLabels.ts` — `Record<EnumType, string>` typé sur `components["schemas"]["XEnum"]` + helper safe avec fallback valeur brute. Re-export depuis `utils/src/index.ts`.
- **Route web** : `routes.ts` (déclaratif `route()`/`layout()`), module route exporte `loader`/`meta`/`headers`/default. `meta` via `pageMeta` (`@/lib/routeMeta`). SSR fetch via `ssrFetch`/`makeLoaderClient` (`@/lib/routeData`).
- **Tests** : miroir sous `apps/web/src/tests/<components|hooks|lib|routes|stores|integration>/`, Vitest + RTL + MSW. Jamais côte-à-côte.
- **Bouton pill discret existant** : `ShareButton.tsx`, `FavoriteButton variant="pill"` — pattern visuel des actions sous le player.
