# @gamestackr/api-client

Hooks TanStack Query partagés entre `apps/web` et `apps/mobile`. La factory `createApiHooks(deps)` encapsule toute la logique de cache et de query keys — chaque app l'instancie une fois en injectant son `apiFetch` et son `AuthAdapter`.

## Démarrer

```bash
# bootstrap workspace (depuis la racine)
pnpm install

# après toute modification de l'API
make api-up && make gen-types
```

## Rôle de la factory

```ts
import { createApiHooks } from "@gamestackr/api-client";

const { useGame, useMe, useLogin, useGamesInfinite, … } = createApiHooks({
  fetcher: apiFetch,   // implémentation spécifique à la plateforme
  auth: authAdapter,   // login / logout / fetchCurrentUser / deleteAccount
});
```

`fetcher` et `auth` sont **fournis par l'app** :

| App | `fetcher` | `auth` |
|---|---|---|
| `apps/web` | `apiFetch` avec auto-refresh cookies httpOnly (`/v1/auth/web/refresh/`) | `loginRequest`, `logoutRequest`, `fetchCurrentUser`, … (`src/api/auth.ts`) |
| `apps/mobile` | `apiFetch` avec Bearer token + refresh SecureStore | adapter équivalent |

Le package ne fait aucune hypothèse sur le transport. Il ne lit ni `document.cookie` ni `SecureStore`.

## Structure

```
packages/api-client/src/
├── index.ts              # surface publique du package
├── types.ts              # ApiFetch, AuthAdapter + types métier (alias depuis @gamestackr/api-types)
├── browseFilters.ts      # état + helpers pour les filtres browse (BrowseFilterState, toggleId…)
├── useDebounced.ts
├── useGroupedReleases.ts
├── useTripleBuffer.ts
├── utils.ts              # extractRelativePath, fetchAllPages, useTabs, countryFlagEmoji…
└── hooks/
    ├── deps.ts           # interface ApiHooksDeps { fetcher, auth }
    ├── index.ts          # createApiHooks — agrège les sous-factories
    ├── auth.ts           # useMe, useLogin, useLogout, useRegister, useVerifyEmail, useResendVerification
    ├── account.ts        # useUpdateProfile, useExportData, useDeleteAccount, useAcceptTerms
    ├── legal.ts          # useLegalDocument
    ├── catalogs.ts       # useGame, useRecentGames, useGamesInfinite, useGamesByGenre/Franchise/Tag/Company/Platform/AgeRating, useGameYearRange
    ├── taxonomies.ts     # useGenres, useGenre, useFranchises, useFranchise, useTags, useTag, usePlatforms, usePlatform, useAgeRatings, useAgeRating, useCountries
    ├── companies.ts      # useCompanies, useStudios, useCompany, useCompanyDevelopedGames, useCompanyPublishedGames, useCompanyGamesDecades
    ├── streaming.ts      # usePlaylistsByGame, usePlaylistsByCreator, usePlaylistsByCreatorInfinite, useCreator, useCreatorGames, useEligibleCreators, useCreatorRowPlaylists, usePlaylist, useHomeRowQuery
    └── watchSessions.ts  # useWatchSessionsContinue, useWatchSessionsHistory, useWatchSessionsByPlaylist, useUpsertWatchSession, useResetWatchSession, useDeleteWatchSession, useBulkUpsertWatchSessions, useClearAllWatchSessions
```

## Conventions de queryKeys

Format : `[domaine, qualificatif, ...params]`. Exemples :

| Pattern | queryKey |
|---|---|
| Entité unique par slug | `["games", "detail", slug]` |
| Liste complète d'un domaine | `["genres", "all"]` |
| Liste filtrée par parent | `["games", "by-genre", id]` |
| Infinite browse | `["games", "infinite", queryString]` |
| Utilisateur courant | `["me"]` |
| Document légal | `["legal", key]` |

Le `queryString` des infinites est sérialisé via `URLSearchParams` dans `buildQueryString` (ordre déterministe) — ne pas passer l'objet `filters` directement.

## Ajouter un hook

1. Identifier le sous-fichier de domaine dans `src/hooks/` (ou en créer un nouveau).
2. Ajouter la fonction dans la sous-factory `createXxxHooks(deps)`.
3. L'exposer dans le `return {}` de cette sous-factory.
4. Si c'est un nouveau fichier, l'importer et le spread dans `createApiHooks` (`hooks/index.ts`).
5. Côté `apps/web`, ajouter le hook dans le destructuring de `src/api/queries.ts` — sinon il ne sera pas exposé à l'app (TypeScript ne râle pas sur un oubli de destructuring).
6. Mettre à jour `apiHooksContract.test.ts` si le hook est lié aux droits utilisateur (`useDeleteAccount`, `useExportData`…).

## Pièges connus

- **Hook ajouté dans la factory mais absent du destructuring `queries.ts`** : le hook est accessible via TypeScript mais jamais appelé dans l'app. Aucune erreur de compilation.
- **`queryKey` avec un objet `filters`** : le cache ne se réconcilie pas entre renders. Toujours sérialiser en string ou en tableau de scalaires.
- **`Module not found: @gamestackr/api-client`** : `pnpm install` à la racine pour relier le workspace.
- **Types périmés après `make gen-types`** : redémarrer le TS server de l'IDE.

## Plus loin

- [`packages/api-types/README.md`](../api-types/README.md) — types générés dont ce package dépend
- [`apps/web/src/api/queries.ts`](../../apps/web/src/api/queries.ts) — instanciation web de `createApiHooks`
- [`CLAUDE.md`](../../CLAUDE.md) — gate CI `api-types-drift` + workflow `make gen-types`
