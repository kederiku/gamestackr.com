# apps/web — instructions Claude (Vite + React 19 + Tailwind 4)

SPA Vite + React 19 + React Router 7 (file-based) + TanStack Query + Zustand + Tailwind 4. Auth par cookies httpOnly. Types partagés via `@gamestackr/api-types`, hooks via `@gamestackr/api-client`.

## Commandes (depuis la racine, jamais `cd apps/web`)

```bash
make web-start             # vite dev (http://localhost:5173, proxy /v1 → :8000)
make web-test              # vitest + RTL + MSW
make web-typecheck         # tsc -b --noEmit
make web-build             # build prod → apps/web/dist/
make web-preview           # serveur statique sur le build
make gen-types             # après modif côté API
```

Tests ciblés : `pnpm --filter web test path/to/file.test.tsx`. Watch : `pnpm --filter web test:watch`.

## Conventions

- **TypeScript strict** — pas de `any` non motivé. Importer les types depuis `@gamestackr/api-types`.
- **Routing** : React Router 7 file-based dans `src/routes/`. Conventions : `_protected.tsx` pour layouts d'auth, `$slug.tsx` pour params dynamiques.
- **Data fetching** : passer par les hooks de `@gamestackr/api-client` (`useGames`, `useMe`, `useLogin`…). Ne pas écrire de `fetch` à la main.
- **Auth flow** : `apiFetch` gère le refresh auto via `/v1/auth/web/refresh/` sur 401. Côté UI, juste `useMe()` et `useLogin()`.
- **State client** : Zustand pour l'état UI persistant (ex. `home/store.ts` pour l'ordre des rows). React Query est la source de vérité pour la donnée serveur — pas de duplication dans Zustand.
- **Styling** : Tailwind 4 + tokens centralisés. Cf. `DESIGN_TOKENS.md` à la racine du workspace. Pas d'inline styles.
- **`cn()`** : utiliser systématiquement pour merger les classes Tailwind (clsx + tailwind-merge). Confirmé sur les 3 derniers refactors.
- **Tests** : Vitest + RTL + MSW. **Tous les tests vivent sous `src/tests/` en arborescence miroir de `src/`** (jamais côte-à-côte des composants). Sous-dossiers : `tests/components/`, `tests/hooks/`, `tests/lib/`, `tests/routes/`, `tests/stores/`, `tests/integration/` (+ sous-dossiers thématiques `browse/`, `studio/`, `game-detail/`, `creator/`, `search/`). Convention validée par le repo (94 fichiers à ce jour).
- **Imports** : ESM, destructurer si possible.

## Pièges

- **`VITE_*` est exposé au build client** — ne JAMAIS y mettre de secret.
- **Dev = proxy Vite `/v1` → `localhost:8000`**, donc `VITE_API_URL` vide en dev. En prod, injecté par `make deploy-web`.
- **CORS / cookies absents** : vérifier `CORS_ALLOWED_ORIGINS` côté API liste bien l'origine (pas de `*` avec credentials).
- **404 sur refresh d'une route en prod** : `.htaccess` SPA absent dans `dist/` (le script de deploy le copie depuis `deploy/o2switch/htaccess-web`).
- **Types périmés après `make gen-types`** : redémarrer le TS server de l'IDE.
- **`@gamestackr/*` workspace introuvable** : `pnpm install` à la racine.

## Stack & structure

```
src/
├── api/                 # apiFetch + AuthAdapter + hooks de api-client (re-export)
├── routes/              # React Router 7 (file-based)
├── components/          # Carousel, Chip, GameImage, *FilterChips…
├── home/store.ts        # Zustand
├── lib/                 # hooks utilitaires (useDocumentMeta…)
└── tests/               # Vitest + handlers MSW
```

## Déploiement o2switch

```bash
make deploy-web                       # full build + rsync
make deploy-web ARGS=--skip-build     # rsync seul (itération rapide)
```

Le script (`deploy/o2switch/deploy-web.sh`) injecte `VITE_API_URL=$O2SWITCH_WEB_API_URL` au build, rsync `dist/`, copie le `.htaccess` SPA.
