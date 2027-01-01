# apps/web — application web React

React Router 7 framework mode (`ssr: true`) — **SSR à la demande** : chaque page est rendue côté serveur à la requête par `server.mjs` (express + `@react-router/express`) servi via Passenger sur o2switch. React 19 + Tailwind 4 + TanStack Query + Zustand. Auth par cookies httpOnly. Types partagés via `@gamestackr/api-types`, hooks via `@gamestackr/api-client`.

## Démarrer

```bash
# depuis la racine du monorepo
make api-up           # le backend doit tourner
make api-superuser    # crée admin/admin12345 si pas encore fait
make web-start        # http://localhost:5173
```

Login dans l'app avec les credentials du superuser.

## Configuration de l'URL API

`apps/web/.env` → `VITE_API_URL` (cf. [`.env.example`](.env.example)).

| Contexte | Valeur |
|---|---|
| Dev local | vide (le proxy Vite `/v1` → `http://localhost:8000` prend le relais) |
| Build production | `https://api.gamestackr.com` (injecté par `make deploy-web`) |

> Toute variable `VITE_*` est **exposée au build** côté client — n'y mettre aucun secret.

## Workflow

```bash
make web-start       # dev server (port 5173)
make web-build-check # compile puis teste le rendu SSR sans API externe
make web-preview     # prévisualisation des fichiers client avec Vite
make web-test        # Vitest + Testing Library + MSW
make web-typecheck   # react-router typegen + tsc -b --noEmit
make gen-types       # après modification de l'API
```

## Stack & structure

```
src/
├── routes.ts                       # config de routes (route()/index()/layout()) — framework mode
├── root.tsx                        # document racine (<Layout> + providers + meta defaults)
├── api/                            # origine API, client, authentification et hooks
├── auth/                           # session et migration des données locales
├── favorites/                      # adaptateurs des favoris
├── routes/                         # composants de route React Router 7
│   ├── home.tsx · browse.tsx
│   ├── games.$slug.tsx · creators.$slug.tsx
│   ├── login.tsx · _protected.tsx
│   └── playlists.$id.videos.$youtubeId.tsx
├── components/                     # Carousel, Chip, GameImage, *FilterChips...
├── home/store.ts                   # Zustand pour l'ordre des rows home
├── lib/                            # hooks utilitaires, routeMeta, routeData…
├── ssr/                            # transport des données publiques
├── watch/                          # écran vidéo, progression et lecteur YouTube
└── tests/                          # vitest + msw handlers
```

Auth flow : `useLogin` → POST `/v1/auth/web/login/` → cookies `access_token` + `refresh_token` (httpOnly, posés par Django) → `useMe` lit `/v1/me/`. Sur 401, `apiFetch` retry après refresh auto via `/v1/auth/web/refresh/`.

## Build & déploiement

`make web-build` produit le serveur dans `apps/web/build/server/` et les ressources publiques dans `apps/web/build/client/`. Définir `VITE_API_URL` avant la compilation. Une valeur vide convient au proxy de développement, mais le serveur compilé exige une URL absolue.

`make web-build-check` compile un bundle séparé dans `apps/web/dist/ssr-check/` avec `VITE_API_URL=http://localhost:8000`. Le [contrôle SSR](scripts/check-ssr.mjs) utilise uniquement ce bundle et des réponses simulées pour vérifier le HTML, les statuts 404 et 503, le cache et la séparation des données serveur et client. Il laisse intact le répertoire `apps/web/build/` utilisé par `server.mjs` et le déploiement avec `--skip-build`.

Déploiement sur o2switch (app Node Passenger) :

```bash
make deploy-web                     # full build SSR + bundle Node + rsync + restart Passenger
make deploy-web ARGS=--skip-build   # rsync seul (itération rapide)
```

Le script ([`deploy/o2switch/deploy-web.sh`](../../deploy/o2switch/deploy-web.sh)) :

1. build SSR avec `VITE_API_URL` figée dans le bundle
2. construit un bundle Node autonome : `build/` + `server.mjs` + `package.json` épuré + `node_modules` embarqué via `npm install --omit=dev` (pas de dépendance au « Run NPM Install » cPanel)
3. rsync vers l'Application root de l'app Node cPanel (`.htaccess` et `tmp/` exclus du rsync)
4. restart Passenger (`touch tmp/restart.txt`)

Mise en place initiale et détails : [`deploy/o2switch/README-web-ssr.md`](../../deploy/o2switch/README-web-ssr.md).

## Pièges connus

- **`Module not found: @gamestackr/api-types`** : `pnpm install` à la racine pour relier les workspaces.
- **CORS / cookies non envoyés** : vérifier que `CORS_ALLOWED_ORIGINS` côté API liste bien l'origine (pas de `*` possible avec `credentials: include`).
- **404/500 en prod** : le routing est géré par Passenger + `server.mjs` (pas de `.htaccess` SPA). Vérifier l'app Node dans cPanel : startup file `server.mjs`, variable `RENDER_BYPASS_TOKEN` présente, puis restart Passenger. Cf. [`deploy/o2switch/README-web-ssr.md`](../../deploy/o2switch/README-web-ssr.md).
- **Types périmés après changement API** : `make gen-types` puis redémarrer le TS server de l'IDE.

## Plus loin

- [`packages/api-client`](../../packages/api-client/) — factory de hooks partagé web/mobile
- [`deploy/o2switch/README-web-ssr.md`](../../deploy/o2switch/README-web-ssr.md) — mise en place et détails du déploiement SSR Node
