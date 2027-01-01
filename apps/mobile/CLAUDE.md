# apps/mobile — instructions Claude (Expo SDK 55 + RN 0.83)

Expo Router 6 (file-based), NativeWind, TanStack Query, JWT en `expo-secure-store`. Consomme l'API Django via `@gamestackr/api-client`.

## Commandes (depuis la racine, jamais `cd apps/mobile`)

```bash
make mobile-start              # expo start (UI Expo : i/a/w, QR Expo Go)
make mobile-ios / mobile-android
make mobile-test               # Jest + RNTL
make mobile-typecheck          # tsc --noEmit
make mobile-e2e                # Maestro (simu/device requis)
make gen-types                 # après modif côté API

# EAS (build cloud)
make mobile-eas-login          # une fois, interactif
make mobile-preview            # build preview Android (~10 min)
make mobile-preview-ios        # build preview iOS (Apple Dev requis)
make mobile-update MSG="..."   # OTA update sur le canal preview
make mobile-builds             # liste les derniers builds EAS
```

Test ciblé : `pnpm --filter mobile test path/to/file.test.tsx`.

## Conventions

- **Workflow managed** Expo : `apps/mobile/android/` et `apps/mobile/ios/` sont gitignorés (régénérés par `expo prebuild` à chaque EAS build). **Ne JAMAIS éditer ces dossiers** — utiliser `app.json` + plugins Expo + `expo-build-properties`.
- **Routing** : Expo Router file-based dans `app/`. `(app)/_layout.tsx` = Stack simple, navigation libre (pas de garde d'auth — le login est optionnel). `app/_layout.tsx` = providers (QueryClient, hydratation auth, `OnboardingGate`).
- **Data fetching** : hooks de `@gamestackr/api-client`. AuthAdapter mobile branche `expo-secure-store`.
- **Styling** : NativeWind (Tailwind RN). Tokens dans `tailwind.config.js`. Pas de `StyleSheet.create` sauf cas justifié.
- **Tests** : Jest + RNTL. Setup dans `jest.setup.ts`. Configuration `jest.config.js`.
- **Versionning** : `expo-updates` pour OTA. Une bump majeure du SDK Expo nécessite rebuild natif (`make mobile-preview`), une bump JS uniquement = `make mobile-update`.

## Pièges

- **`localhost` ne marche pas sur device physique** — mettre l'IP du Mac dans `apps/mobile/.env` (`EXPO_PUBLIC_API_URL=http://<IP>:8000`). `ipconfig getifaddr en0` pour la trouver.
- **Émulateur Android** : `http://10.0.2.2:8000`.
- **Metro ne relit pas `.env` à chaud** : restart d'Expo obligatoire après changement.
- **`EXPO_PUBLIC_*` est exposé au bundle client** — aucun secret dedans.
- **Cache Metro pollué** : `pnpm --filter mobile start -- --clear` pour reset.
- **Pas de modif dans `android/` ou `ios/`** : ces dossiers sont régénérés par `expo prebuild` côté EAS, toute modif locale sera écrasée.

## Stack & structure

```
app/                       # Expo Router (file-based)
├── _layout.tsx            # providers : QueryClient, hydratation auth, OnboardingGate
├── index.tsx              # attend hydratation → /onboarding ou /(app)/(tabs)
├── onboarding.tsx
├── login.tsx
├── register.tsx
└── (app)/                 # navigation libre, login optionnel
    ├── _layout.tsx        # Stack simple (pas de garde d'auth)
    ├── (tabs)/            # index / browse / profile
    └── <taxonomies>/      # games, genres, franchises, platforms, tags, studios,
                           # creators, age-ratings, playlists
src/
├── api/                   # client Bearer et instance api de createApiHooks
├── auth/                  # session et migration des données locales
├── components/            # interface et composants réutilisables
├── favorites/             # adaptateurs des favoris
├── home/store.ts          # Zustand, rangées calculées dans @gamestackr/utils
└── watch/                 # écran vidéo, progression et lecteur YouTube
__tests__/                 # Jest + RNTL
.maestro/                  # tests E2E Maestro
```

## OTA & releases

- Canal `preview` : interne, à jour à chaque `make mobile-update`.
- Canal `production` : App Store / Play Store. Process séparé (eas submit).

## Privacy & RGPD

- **URLs légales** : importer depuis `@gamestackr/constants` (`LEGAL_URLS` / `LEGAL_PATHS`). Ne jamais hardcoder les chemins des pages légales dans les composants.
- **Textes & versions** : les documents légaux sont éditables dans l'admin Django (`legal.LegalDocument`) et servis par l'API (`GET /v1/legal/{key}/`) — plus de texte ni de versions en dur. La `version` (qui pilote la re-demande de consentement) se bump dans l'admin ; le mobile n'a rien à synchroniser (il ouvre les pages web).
- **Manifest iOS** : `app.json` → `expo.ios.privacyManifests.NSPrivacyCollectedDataTypes` doit rester cohérent avec les déclarations App Store Connect. Voir [`docs/legal/store-data-safety-checklist.md`](../../docs/legal/store-data-safety-checklist.md).
- **Google Play** : l'URL de suppression de compte déclarée dans la console est `https://gamestackr.com/confidentialite#droits`. Vérifier qu'elle reste accessible avant toute soumission.
- **Contrat hooks** : si `useDeleteAccount` ou `useExportData` sont modifiés, mettre à jour `apiHooksContract.test.ts`.

## Divergences & dette connue (suivi)

Items structurels assumés (audit) — à garder en tête, pas des bugs :

- **Home web ≈ mobile (parité d'algo, rendu natif)** : depuis le chantier parité, le store mobile (`src/home/store.ts`, persist v5) implémente le même `generate` que le web (4 sources `tag | genre | franchise | creator`, dédup par titre, insertion creator toutes les 5 positions, filtre `games_count >= 10`) et la home a hero + tendances + continue watching. Le **rendu** reste natif (FlatList, swipe, Alert) et n'est pas mutualisé : toute évolution d'une row doit toujours être portée des deux côtés explicitement. Divergences assumées restantes : l'auto-advance du hero s'arrête à la première interaction (pas de pause/resume hover) et l'état d'erreur home n'apparaît que sans `rowOrder` persisté.
- **Couverture de tests mobile** : historiquement plus mince que le web (~20 suites pour ~48 composants/hooks). Priorité d'extension quand on touche : `FilterSheet`/`FilterSection`/`ActiveFiltersBar`, `PlaylistAccordion`, `CoverLightbox`, `HomeRow`. Les helpers purs sont désormais couverts via `@gamestackr/utils`.
- **Inventaire hooks `createApiHooks`** : `apps/mobile/src/api/queries.ts` expose **toute** la factory (`@gamestackr/api-client`) via l'objet `api` — un hook ajouté à la factory est immédiatement consommable côté mobile sans re-câblage (`apiHooksContract.test.ts` verrouille cette surface exacte). Les hooks RGPD `useUpdateProfile` / `useExportData` sont consommés par l'écran `/settings` (parité avec `/profile/settings` web).
