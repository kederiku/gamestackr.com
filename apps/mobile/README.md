# apps/mobile — application mobile Expo

App React Native (Expo SDK 54, Expo Router 6) qui consomme l'API Django. Auth JWT persistée dans le keychain, types partagés via `@gamestackr/api-types`.

## Démarrer

```bash
# depuis la racine du monorepo
make api-up           # le backend doit tourner
make api-superuser    # crée admin/admin12345 si pas encore fait
make mobile-start     # ouvre l'UI Expo (QR + commandes)
```

Dans le terminal Expo : `i` (iOS), `a` (Android), `w` (web), ou scanner le QR avec **Expo Go** sur ton téléphone.

Login dans l'app avec les credentials du superuser.

## Configuration de l'URL API

`apps/mobile/.env` → `EXPO_PUBLIC_API_URL`. Selon la cible :

| Cible | URL |
|---|---|
| Simulateur iOS / web | `http://localhost:8000` |
| Émulateur Android | `http://10.0.2.2:8000` |
| Device physique (Wi-Fi) | `http://<IP-mac>:8000` (`ipconfig getifaddr en0`) |

> Tout changement de `.env` impose un **restart d'Expo** (Metro ne le relit pas à chaud).

## Workflow

```bash
make mobile-start              # dev server
make mobile-test               # Jest + RNTL
make mobile-typecheck          # tsc --noEmit
make mobile-e2e                # Maestro (simu/device requis)
make gen-types                 # après modification de l'API
```

## Stack & structure

```
app/                  # Expo Router (file-based)
├── _layout.tsx       # providers : QueryClient, hydratation auth
├── index.tsx         # redirige login ↔ home
├── login.tsx
└── (app)/            # routes protégées
    ├── _layout.tsx   # garde d'auth
    └── index.tsx     # appel /api/me/

src/
├── api/{client,queries}.ts     # apiFetch + hooks TanStack Query
├── auth/{store,storage}.ts     # Zustand + expo-secure-store
└── components/Button.tsx       # NativeWind
```

Auth flow : login → tokens persistés en secure-store → `/api/me/` → store Zustand. Sur 401, `apiFetch` retry après refresh JWT auto.

## Pièges connus

- **Device physique → `localhost` ne marche pas** : utiliser l'IP LAN du Mac.
- **Tests cassent avec `react-test-renderer 19.2`** : `pnpm.overrides` à la racine force `19.1.0`. Si erreur persiste : `rm -rf node_modules && pnpm install`.
- **Expo Go fige** : shake → Reload, ou tuer l'app et relancer.

## Plus loin

- Builds production : `eas.json` est un placeholder, configurer un compte EAS pour builder réellement.
- [Documentation Expo Router](https://docs.expo.dev/router/introduction/) · [NativeWind](https://www.nativewind.dev/)
