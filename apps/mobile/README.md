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
    └── index.tsx     # appel /v1/me/

src/
├── api/{client,queries}.ts     # apiFetch + hooks TanStack Query
├── auth/{store,storage}.ts     # Zustand + expo-secure-store
└── components/Button.tsx       # NativeWind
```

Auth flow : login → tokens persistés en secure-store → `/v1/me/` → store Zustand. Sur 401, `apiFetch` retry après refresh JWT auto.

## Build preview EAS (lien de téléchargement)

Pour partager un build installable (interne) sans passer par les stores. Le profil `preview` (cf. [`eas.json`](eas.json)) cible le canal `preview` et pointe sur `https://api.gamestackr.com` au build.

### Pré-requis (une fois)

1. Compte Expo (gratuit) sur <https://expo.dev>. Le projet est lié à `owner: kederiku` / `projectId: 1f6424a4-…` (cf. `app.json`).
2. CLI EAS — pas besoin d'installer en global, le repo l'utilise via `pnpm dlx` :
   ```bash
   pnpm dlx eas-cli@latest login
   ```

### Android (APK, gratuit)

```bash
cd apps/mobile
pnpm dlx eas-cli@latest build --profile preview --platform android
```

À la fin (≈ 10–15 min), la CLI affiche :
- une **URL de build** sur `expo.dev/.../builds/<id>` qui sert l'`.apk` directement (à partager) ;
- un **QR code** pointant sur cette URL.

L'utilisateur ouvre le lien sur son Android, télécharge l'APK et l'installe (autoriser les sources inconnues une fois).

### iOS (TestFlight ou device ad-hoc)

```bash
pnpm dlx eas-cli@latest build --profile preview --platform ios
```

Nécessite un compte **Apple Developer payant** (99 $/an). Deux options :
- **TestFlight** (recommandé) : EAS pousse le build, Apple le distribue par email/lien.
- **Ad-hoc** : enregistrer les UDIDs des devices testeurs avec `eas device:create`, puis le build ne tourne que sur ces devices.

Sans compte payant, partager via Expo Go (`make mobile-start` → QR) reste l'option la plus simple en dev.

### OTA updates (entre deux builds)

Pour pousser un fix JS-only sans rebuild :
```bash
pnpm dlx eas-cli@latest update --channel preview --message "fix lib X"
```
Les apps preview déjà installées récupèrent l'update au prochain démarrage (cf. `app.json` → `runtimeVersion.policy: appVersion`).

### Voir / gérer les builds

Tous les builds sont listés sur <https://expo.dev/accounts/kederiku/projects/gamestackr-mobile/builds>.

## Pièges connus

- **Device physique → `localhost` ne marche pas** : utiliser l'IP LAN du Mac.
- **Tests cassent avec `react-test-renderer 19.2`** : `pnpm.overrides` à la racine force `19.1.0`. Si erreur persiste : `rm -rf node_modules && pnpm install`.
- **Expo Go fige** : shake → Reload, ou tuer l'app et relancer.
- **`eas build` échoue avec "Project not configured"** : exécuter `eas init` une fois — devrait juste vérifier que le `projectId` du `app.json` est bon.

## Plus loin

- [Documentation Expo Router](https://docs.expo.dev/router/introduction/) · [NativeWind](https://www.nativewind.dev/) · [EAS Build](https://docs.expo.dev/build/introduction/)
