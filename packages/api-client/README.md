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

export const api = createApiHooks({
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

Les applications importent les symboles publics de [src/index.ts](src/index.ts) via `@gamestackr/api-client`. Chaque application exporte directement `api` depuis son module `src/api/queries.ts`. Un composant appelle par exemple `api.useGame(slug)`.

| Module | Responsabilité |
|---|---|
| [hooks/](src/hooks/) | Construction des hooks TanStack Query par domaine et assemblage dans `createApiHooks` |
| [catalog/](src/catalog/) | Construction des URL, clés et options de requête communes aux hooks et aux loaders SSR |
| [queryKeys.ts](src/queryKeys.ts) | Clés et préfixes d’invalidation |
| [favorites/](src/favorites/) | Validation des favoris locaux, conversion des réponses et actions sur les deux sources |
| [watch/](src/watch/) | Reprise, progression par épisode et indicateurs de playlist |
| [localMigration.ts](src/localMigration.ts) | Conversion des collections anonymes vers les lots acceptés par l’API |
| [types.ts](src/types.ts) | Contrats des adaptateurs et types extraits de `@gamestackr/api-types` |

Les hooks des applications choisissent la source en fonction de la session et gèrent la persistance. Les hooks communs reçoivent les opérations dont ils ont besoin. Le client partagé reste indépendant du DOM, de React Native et des routeurs.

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
5. Pour une requête publique utilisée en SSR, partager ses options dans `src/catalog/` et les exporter via l’index. Conserver le transport et la stratégie de cache serveur dans le web.
6. Vérifier les tests `apiHooksContract` des deux applications et couvrir les résultats du hook. Pour un ajout aux listes, tester le parcours anonyme et le parcours connecté.

## Pièges connus

- Pour la pagination du catalogue, réutiliser la sérialisation des filtres de [catalog/games.ts](src/catalog/games.ts). Des paramètres ordonnés différemment créent deux entrées de cache.
- **`Module not found: @gamestackr/api-client`** : `pnpm install` à la racine pour relier le workspace.
- **Types périmés après `make gen-types`** : redémarrer le TS server de l'IDE.

## Plus loin

- [`packages/api-types/README.md`](../api-types/README.md) — types générés dont ce package dépend
- [`apps/web/src/api/queries.ts`](../../apps/web/src/api/queries.ts) — instanciation web de `createApiHooks`
- [`apps/mobile/src/api/queries.ts`](../../apps/mobile/src/api/queries.ts) — instanciation mobile
- [`CLAUDE.md`](../../CLAUDE.md) — gate CI `api-types-drift` + workflow `make gen-types`
