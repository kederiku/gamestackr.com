---
name: react-query
description: Patterns TanStack Query dans le repo — hooks centralisés dans packages/api-client/src/hooks/ (factory createApiHooks par domaine), exposés via l'objet api (apps/web/src/api/queries.ts), QueryClient dans apps/web/src/root.tsx. queryKeys centralisées dans queryKeys.ts, cache manipulation via useQueryClient (invalidate, cancel, remove, setQueryData), optimistic updates, infinite queries (useGamesInfinite avec queryString sérialisé en queryKey). À utiliser quand l'utilisateur dit "ajoute un hook de query", "mutation pour…", "invalidate ce cache", "optimistic update", "infinite scroll", "prefetch", "stale time", "polling", "synchronise X après Y".
---

# TanStack Query — patterns du repo

`apps/web` + `apps/mobile` consomment l'API via des hooks centralisés dans **`packages/api-client/src/hooks/`** (factory `createApiHooks` + sous-fichiers par domaine). Les composants utilisent ces hooks, **ne créent jamais leur propre `useQuery`** ad-hoc.

## Sources à connaître

| Fichier | Rôle |
|---|---|
| `packages/api-client/src/hooks/index.ts` | Factory `createApiHooks(deps)` — agrège les sous-factories par domaine |
| `packages/api-client/src/hooks/catalogs.ts` | Hooks jeux, browse infini, year-range |
| `packages/api-client/src/hooks/taxonomies.ts` | Genres, franchises, tags, platforms, age-ratings |
| `packages/api-client/src/hooks/auth.ts` | `useMe`, `useLogin`, `useLogout`, `useRegister`… |
| `packages/api-client/src/hooks/companies.ts` | Studios, publishers, `useCompany`… |
| `packages/api-client/src/hooks/streaming.ts` | Playlists, creators, videos |
| `packages/api-client/src/hooks/watchSessions.ts` | Historique, upsert, delete |
| `packages/api-client/src/hooks/account.ts` | Profil, export RGPD, suppression de compte |
| `packages/api-client/src/hooks/legal.ts` | Documents légaux, consentement |
| `packages/api-client/src/hooks/favorites.ts` | Favoris + migration au login |
| `packages/api-client/src/hooks/search.ts` | Recherche globale (clés `global-search`) |
| `packages/api-client/src/queryKeys.ts` | **Source unique des query keys** — partagées hooks + loaders SSR |
| `apps/web/src/api/queries.ts` | Instancie `createApiHooks` et expose la surface unique `api` (`import { api } from "@/api/queries"`) |
| `apps/web/src/root.tsx` | `useState(() => new QueryClient(...))` + `<QueryClientProvider>` |

## Convention queryKey — centralisées dans `queryKeys.ts`

**Toutes** les clés vivent dans `packages/api-client/src/queryKeys.ts` (tuples `as const`, du plus général au plus spécifique). Hooks ET loaders SSR lisent la même clé par construction — une clé reconstruite à la main casserait silencieusement l'hydratation SSR.

```ts
queryKeys.me()                          // ["me"]
queryKeys.games.recent()                // ["games", "recent"]
queryKeys.games.detail(slug)            // ["games", "detail", slug]
queryKeys.games.infinite(queryString)   // ["games", "infinite", queryString]
queryKeys.games.all()                   // ["games"] — préfixe d'invalidation du domaine
```

L'invalidation hiérarchique fonctionne par préfixe :

```ts
qc.invalidateQueries({ queryKey: queryKeys.games.all() });         // tout le domaine "games"
qc.invalidateQueries({ queryKey: queryKeys.games.detail(slug) });  // ciblé
```

**Cas particulier — `useGamesInfinite`** : les filtres sont sérialisés en `queryString` canonique (ordre déterministe via `URLSearchParams`, cf. `buildQueryString` dans `catalogs.ts`) qui devient le dernier segment de la clé : `queryKeys.games.infinite(queryString)`. Même filtres → même string → même cache. Reproduire ce pattern pour tout hook infinite avec params dynamiques.

**Ajouter une query ⇒ ajouter sa clé dans `queryKeys.ts`** (et nulle part ailleurs).

## Ajouter un nouveau hook query

**1. Déclarer la clé dans `packages/api-client/src/queryKeys.ts`** :

```ts
myResource: {
  detail: (id: string | undefined) => ["my-resource", "detail", id] as const,
},
```

**2. Ajouter le hook dans le bon fichier de `packages/api-client/src/hooks/`** (selon le domaine) :

```ts
// packages/api-client/src/hooks/catalogs.ts (extrait)
import { useQuery } from "@tanstack/react-query";
import type { components } from "@gamestackr/api-types";
import { queryKeys } from "../queryKeys";
import type { ApiHooksDeps } from "./deps";

type MyResource = components["schemas"]["MyResource"];

export function createCatalogHooks({ fetcher }: ApiHooksDeps) {
  // ...hooks existants...

  function useMyResource(id: string) {
    return useQuery<MyResource>({
      queryKey: queryKeys.myResource.detail(id),
      queryFn: () => fetcher<MyResource>(`/v1/my-resource/${id}/`),
      enabled: Boolean(id),
      staleTime: 5 * 60 * 1000,
    });
  }

  return {
    // ...hooks existants...
    useMyResource,
  };
}
```

C'est tout côté exposition : le hook est **disponible immédiatement** via l'objet `api` côté web (`import { api } from "@/api/queries"` puis `api.useMyResource(id)`) et via l'instance mobile — aucune ré-exportation manuelle. **Mettre à jour les tests de contrat** (`apps/web/src/tests/lib/apiHooksContract.test.ts` + `apps/mobile/__tests__/apiHooksContract.test.ts`) qui verrouillent la liste exacte des hooks.

## Ajouter une mutation

```ts
// Dans le fichier hooks/xxx.ts approprié
import { useMutation, useQueryClient } from "@tanstack/react-query";

function useUpdateMe({ fetcher }: ApiHooksDeps) {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateMePayload) =>
      fetcher<Me>("/v1/me/", { method: "PATCH", body: JSON.stringify(input) }),

    onSuccess: (updated) => {
      qc.setQueryData(queryKeys.me(), updated);
      qc.invalidateQueries({ queryKey: queryKeys.games.all() });
    },
  });
}
```

## Patterns de cache après mutation

| Pattern | Quand |
|---|---|
| `qc.invalidateQueries({ queryKey: [...] })` | Cas par défaut. Marque stale + refetch si monté. **Le plus sûr.** |
| `qc.setQueryData([...], data)` | On connaît la nouvelle valeur exacte (mutation a renvoyé l'objet) → évite un round-trip. |
| `qc.removeQueries({ queryKey: [...] })` | Logout, suppression d'une ressource — purge totale. |
| `qc.cancelQueries({ queryKey: [...] })` | Avant un optimistic update — éviter qu'un fetch en cours écrase le state optimistic. |

**Pattern d'optimistic update** :

```ts
return useMutation({
  mutationFn: () => fetcher("/v1/logout/", { method: "POST" }),

  onMutate: async () => {
    await qc.cancelQueries({ queryKey: queryKeys.me() });
    const previous = qc.getQueryData<Me>(queryKeys.me());
    qc.setQueryData(queryKeys.me(), null);
    return { previous };
  },

  onError: (_err, _input, context) => {
    qc.setQueryData(queryKeys.me(), context?.previous);
  },

  onSettled: () => {
    qc.invalidateQueries({ queryKey: queryKeys.me() });
  },
});
```

## Infinite queries

Pattern réel du repo (`useGamesInfinite` dans `catalogs.ts`) — pagination par **URL `next`** (cursor), pas par numéro de page :

```ts
import { useInfiniteQuery } from "@tanstack/react-query";
import { queryKeys } from "../queryKeys";
import { extractRelativePath } from "../utils";

function useGamesInfinite(filters: InfiniteFilters) {
  const queryString = buildQueryString(filters); // sérialisation canonique (ordre déterministe)

  return useInfiniteQuery({
    queryKey: queryKeys.games.infinite(queryString),
    queryFn: ({ pageParam }: { pageParam?: string }) => {
      // Le serveur renvoie `next` avec le cursor encodé — on suit cette URL telle quelle.
      const url = pageParam ? extractRelativePath(pageParam) : `/v1/games/?${queryString}`;
      return fetcher<PaginatedGames>(url);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.next ?? undefined,
    staleTime: STALE_TIMES.catalog,
    placeholderData: keepPreviousData,
  });
}
```

Consommer côté composant :

```tsx
const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = useGamesInfinite(params);
const games = data?.pages.flatMap(p => p.results) ?? [];
```

Pour le trigger viewport-bound : `useInfiniteScroll` dans `apps/web/src/lib/` — déjà câblé pour ça. Ne pas réécrire.

## staleTime — calibration

| Donnée | `staleTime` conseillé |
|---|---|
| User courant (`useMe`) | `1-5 min` |
| Catalogue jeu (read-mostly) | `5-30 min` |
| Listes paginées | `1-5 min` |
| Donnée en quasi temps réel (notifications) | `0` ou polling avec `refetchInterval` |
| Donnée 100% immutable côté serveur | `Infinity` + invalidation manuelle aux events qui la modifient |

**Default global** : défini dans `root.tsx` (`staleTime: STALE_TIMES.user`). À surclasser dans le hook si nécessaire.

## Polling / refresh périodique

```ts
useQuery({
  queryKey: ["job", id, "status"],
  queryFn: () => fetcher(`/v1/jobs/${id}/`),
  refetchInterval: (q) => q.state.data?.status === "done" ? false : 2000,
});
```

À utiliser parcimonieusement (coût réseau + serveur).

## Prefetching

```ts
const qc = useQueryClient();

<Link
  to={`/games/${slug}`}
  onMouseEnter={() => qc.prefetchQuery({
    queryKey: ["game", slug],
    queryFn: () => fetcher(`/v1/games/${slug}/`),
  })}
>
```

## Tests — MSW intercepte tout

```tsx
import { render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "@/tests/msw/server";
import { buildFakeGame, withQueryClient } from "@/tests/utils";

it("displays the game when API returns 200", async () => {
  server.use(
    http.get("/v1/games/zelda-totk/", () =>
      HttpResponse.json(buildFakeGame({ name: "Tears of the Kingdom" })),
    ),
  );
  render(withQueryClient(<MyComponent slug="zelda-totk" />));
  expect(await screen.findByText("Tears of the Kingdom")).toBeInTheDocument();
});
```

Helpers réels : `renderRoute` / `withQueryClient` / `withQueryClientAndRouter` + builders `buildFake*` dans `apps/web/src/tests/utils.tsx`.

Pour les tests d'erreur :

```ts
server.use(http.get("/v1/games/zelda-totk/", () => new HttpResponse(null, { status: 500 })));
```

## Anti-patterns

- **Créer un `useQuery` dans le composant** au lieu d'aller dans `packages/api-client/src/hooks/` → duplication, queryKeys inconsistants.
- **`fetch` direct** dans un composant → bypass de l'auth refresh + des types. Bloquant en review.
- **Clé reconstruite à la main hors de `queryKeys.ts`** (ex. `["games", "detail", slug]` inline) → divergence silencieuse avec les loaders SSR, hydratation cassée. Toujours `queryKeys.*`.
- **queryKey non sérialisable** (`new Date()`, objet avec fonctions) → React Query ne peut pas l'identifier proprement. Utiliser des primitives.
- **Mutation sans `onSuccess` / `invalidate`** → le cache reste périmé, l'UI ment.
- **`enabled: !!user`** dans un hook qui retourne `data: undefined` non géré côté composant → crash potentiel. Toujours garder le rendering.
- **`staleTime: Infinity` partout** → donnée obsolète silencieuse, bug pénible à debug.
- **Optimistic update sans rollback** (`onError`) → si l'API échoue, l'UI ment durablement.

## Réfléchir avant d'ajouter

- "Le user veut voir la donnée fraîche après son action" → `invalidateQueries` derrière la mutation.
- "Le user attend une réponse instantanée alors que c'est lent" → optimistic update avec rollback.
- "Les données sont liées entre elles" → cascader avec `enabled: !!firstQuery.data` et la 2e queryKey qui utilise le résultat de la 1ère.

## Enchaînement typique

1. `new-endpoint` — créer l'endpoint API.
2. `gen-types` — exposer les types.
3. `react-query` (cette skill) — déclarer la clé dans `queryKeys.ts`, ajouter le hook dans le bon fichier de `packages/api-client/src/hooks/`, mettre à jour les `apiHooksContract.test.ts` (web + mobile).
4. `new-component-web` ou route — consommer le hook.
5. `test-writer` — MSW + assertions sur les états (loading, success, error).
