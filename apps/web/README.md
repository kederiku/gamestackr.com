# apps/web — application web React

App SPA Vite + React 19 + Tailwind 4 + React Router 7 + TanStack Query. Consomme `api.gamestackr.com/v1/...` avec auth par cookie httpOnly. Types partagés via `@gamestackr/api-types`, hooks via `@gamestackr/api-client`.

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
make web-build       # build statique vers apps/web/dist/
make web-preview     # serveur statique sur le build
make web-test        # Vitest + Testing Library + MSW
make web-typecheck   # tsc -b --noEmit
make gen-types       # après modification de l'API
```

## Stack & structure

```
src/
├── api/{auth,client,queries}.ts    # apiFetch + AuthAdapter + hooks (api-client)
├── routes/                         # React Router 7 file-based
│   ├── home.tsx · browse.tsx
│   ├── games.$slug.tsx · creators.$slug.tsx
│   ├── login.tsx · _protected.tsx
│   └── playlists.$id.videos.$youtubeId.tsx
├── components/                     # Carousel, Chip, GameImage, *FilterChips...
├── home/store.ts                   # Zustand pour l'ordre des rows home
├── lib/                            # hooks utilitaires (useDocumentMeta, etc.)
└── tests/                          # vitest + msw handlers
```

Auth flow : `useLogin` → POST `/v1/auth/web/login/` → cookies `access_token` + `refresh_token` (httpOnly, posés par Django) → `useMe` lit `/v1/me/`. Sur 401, `apiFetch` retry après refresh auto via `/v1/auth/web/refresh/`.

## Build & déploiement

Build statique (`apps/web/dist/`) déployé sur o2switch via :

```bash
make deploy-web                 # full build + rsync vers $O2SWITCH_WEB_PATH
make deploy-web ARGS=--skip-build   # rsync seul (itération rapide)
```

Le script ([`deploy/o2switch/deploy-web.sh`](../../deploy/o2switch/deploy-web.sh)) injecte `VITE_API_URL=$O2SWITCH_WEB_API_URL` au build et copie [`htaccess-web`](../../deploy/o2switch/htaccess-web) (force HTTPS, fallback SPA, cache long sur assets fingerprintés).

## Pièges connus

- **`Module not found: @gamestackr/api-types`** : `pnpm install` à la racine pour relier les workspaces.
- **CORS / cookies non envoyés** : vérifier que `CORS_ALLOWED_ORIGINS` côté API liste bien l'origine (pas de `*` possible avec `credentials: include`).
- **Routes qui refresh en 404 en prod** : le `.htaccess` SPA doit être présent (`make deploy-web` le copie dans `dist/`).
- **Types périmés après changement API** : `make gen-types` puis redémarrer le TS server de l'IDE.

## Plus loin

- [`packages/api-client`](../../packages/api-client/) — factory de hooks partagé web/mobile
- [`deploy/o2switch/README.md`](../../deploy/o2switch/README.md) — détails du déploiement
