# apps/web — instructions Claude (React Router 7 framework mode + React 19 + Tailwind 4)

Web app en **React Router 7 framework mode** (`@react-router/dev`, **`ssr: true`**) : **SSR à la demande** — chaque page rendue côté serveur à la requête (head + JSON-LD + contenu réel pour crawlers IA/Google/scrapers sociaux), toujours frais. React 19 + TanStack Query + Zustand + Tailwind 4 (plugin `@tailwindcss/vite`). Auth par cookies httpOnly. Types partagés via `@gamestackr/api-types`, hooks via `@gamestackr/api-client`.

- **Routing** : config dans `src/routes.ts` (`route()/index()/layout()`), document racine `src/root.tsx` (`<Layout>` + providers + `meta` defaults). Head d'une route = export `meta` (`src/lib/routeMeta.ts` → `pageMeta`). Données rendues côté serveur = export `loader` (`src/lib/routeData.ts` : `prefetchDetail`/`prefetchTaxonomyHub`/`prefetchList` → `dehydrate`) lu via `<HydrationBoundary>`. Les loaders tournent **par requête** (serveur) + **client** (navigation).
- **Fetch des loaders** : `ssrFetch` (`src/ssr/publicFetch.ts`) — en SSR : cache mémoire (TTL 5 min, borne la charge API) + header `X-Render-Token` (exemption throttle, cf. `apps/api/core/throttling.py`). Le secret n'est jamais dans le bundle client (garde `import.meta.env.SSR`).
- **Prod** : serveur Node `apps/web/server.mjs` (express + `@react-router/express`) servi par Passenger sur o2switch. Déploiement : `deploy/o2switch/README-web-ssr.md`.
- **Tests** : config séparée `vitest.config.ts` (le plugin reactRouter est incompatible avec Vitest dans le même fichier). Tailwind tests via `postcss.config.js`.

## Commandes (depuis la racine, jamais `cd apps/web`)

```bash
make web-start             # react-router dev (http://localhost:5173, proxy /v1 → :8000)
make web-test              # vitest + RTL + MSW
make web-typecheck         # react-router typegen + tsc -b --noEmit
make web-build             # react-router build (SSR) → apps/web/build/{server,client}/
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
- **Prod = app Node SSR** (Passenger), pas des fichiers statiques. Le routing est géré par Passenger + `server.mjs` (plus de `.htaccess` SPA ; `htaccess-web` est obsolète). Si le site répond 404/500 en prod : vérifier l'app Node cPanel (startup file `server.mjs`, env `RENDER_BYPASS_TOKEN`, restart Passenger). Cf. `deploy/o2switch/README-web-ssr.md`.
- **Types périmés après `make gen-types`** : redémarrer le TS server de l'IDE.
- **`@gamestackr/*` workspace introuvable** : `pnpm install` à la racine.

## Stack & structure

```
src/
├── api/                 # apiFetch, AuthAdapter et instance api de createApiHooks
├── auth/                # session et migration des données locales
├── favorites/           # adaptateurs des favoris
├── routes/              # React Router 7 (file-based)
├── components/          # Carousel, Chip, GameImage, *FilterChips…
├── home/store.ts        # Zustand, rangées calculées dans @gamestackr/utils
├── lib/                 # utilitaires communs, stockage et loaders routeData
├── ssr/                 # transport et cache des réponses publiques
├── watch/               # écran vidéo, progression, autoplay et lecteur YouTube
└── tests/               # Vitest + handlers MSW
```

## Déploiement o2switch

```bash
make deploy-web                       # full build + rsync
make deploy-web ARGS=--skip-build     # rsync seul (itération rapide)
```

Le script (`deploy/o2switch/deploy-web.sh`) build en SSR (`VITE_API_URL` figée dans le bundle), crée un bundle Node autonome (`build/` + `server.mjs` + `package.json` épuré aux versions pinnées + un **`node_modules` embarqué** via `npm install --omit=dev`), rsync vers l'**Application root** de l'app Node cPanel, puis restart Passenger (`touch tmp/restart.txt`). On embarque `node_modules` (deps web 100% pur JS → portable) pour **ne pas dépendre du « Run NPM Install » cPanel** (non fiable). Mise en place initiale + détails : `deploy/o2switch/README-web-ssr.md`.
