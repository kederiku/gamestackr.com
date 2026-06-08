---
name: react-query
description: Patterns TanStack Query dans le repo — hooks centralisés dans packages/api-client/src/hooks/ (factory createApiHooks par domaine), instanciés dans apps/web/src/api/queries.ts, QueryClient dans apps/web/src/root.tsx. queryKeys tuple-style, cache manipulation via useQueryClient (invalidate, cancel, remove, setQueryData), optimistic updates, infinite queries (useGamesInfinite avec queryString sérialisé en queryKey). À utiliser quand l'utilisateur dit "ajoute un hook de query", "mutation pour…", "invalidate ce cache", "optimistic update", "infinite scroll", "prefetch", "stale time", "polling", "synchronise X après Y".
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
| `apps/web/src/api/queries.ts` | Instancie `createApiHooks` + expose les hooks via destructuring nommé |
| `apps/web/src/root.tsx` | `useState(() => new QueryClient(...))` + `<QueryClientProvider>` |

## Convention queryKey — tuple-style

Tous les `queryKey` du repo suivent ce pattern :

```ts
["me"]                                    // ressource singleton
["games", "recent"]                       // ressource + sous-ressource
["games", "by-genre", id]                 // ressource + sous-ressource + identifiant
["games", "by-franchise", id]
["games", "by-tag", id]
["playlists", playlistId, "videos"]       // ressource imbriquée
```

Règle d'or : **du plus général au plus spécifique**. Permet l'invalidation hiérarchique :

```ts
qc.invalidateQueries({ queryKey: ["games"] });           // invalide TOUT ce qui commence par "games"
qc.invalidateQueries({ queryKey: ["games", "by-genre", 42] }); // ciblé
```

**Cas particulier — `useGamesInfinite`** : les params sont sérialisés en `queryString` qui devient le 2e segment de queryKey :

```ts
const queryString = new URLSearchParams(params).toString();
return useInfiniteQuery({
  queryKey: ["games-infinite", queryString],
  // ...
});
```

→ Une mutation de queryString = nouveau cache, pas de fusion accidentelle. Reproduire ce pattern si tu ajoutes un hook infinite avec params dynamiques.

## Ajouter un nouveau hook query

**1. Ajouter dans le bon fichier de `packages/api-client/src/hooks/`** (selon le domaine) :

```ts
// packages/api-client/src/hooks/catalogs.ts (extrait)
import { useQuery } from "@tanstack/react-query";
import type { components } from "@gamestackr/api-types";
import type { ApiHooksDeps } from "./deps";

type MyResource = components["schemas"]["MyResource"];

export function createCatalogHooks({ fetcher }: ApiHooksDeps) {
  // ...hooks existants...

  function useMyResource(id: string) {
    return useQuery<MyResource>({
      queryKey: ["my-resource", id],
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

**2. Exposer dans le destructuring de `apps/web/src/api/queries.ts`** :

```ts
export const {
  // ...hooks existants...
  useMyResource,
} = createApiHooks({ fetcher: apiFetch, auth });
```

Si tu oublies cette ligne, TypeScript ne râle pas (le hook existe dans la factory mais n'est pas ré-exporté). Côté mobile, importer directement depuis `@gamestackr/api-client`.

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
      qc.setQueryData(["me"], updated);
      qc.invalidateQueries({ queryKey: ["games"] });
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
    await qc.cancelQueries({ queryKey: ["me"] });
    const previous = qc.getQueryData<Me>(["me"]);
    qc.setQueryData(["me"], null);
    return { previous };
  },

  onError: (_err, _input, context) => {
    qc.setQueryData(["me"], context?.previous);
  },

  onSettled: () => {
    qc.invalidateQueries({ queryKey: ["me"] });
  },
});
```

## Infinite queries

```ts
import { useInfiniteQuery } from "@tanstack/react-query";

function useGamesInfinite(params: GamesParams, { fetcher }: ApiHooksDeps) {
  const queryString = new URLSearchParams(params).toString();

  return useInfiniteQuery({
    queryKey: ["games-infinite", queryString],
    queryFn: ({ pageParam = 1 }) =>
      fetcher<Paginated<Game>>(`/v1/games/?page=${pageParam}&${queryString}`),
    getNextPageParam: (lastPage) => {
      if (!lastPage.next) return undefined;
      const url = new URL(lastPage.next);
      return Number(url.searchParams.get("page") ?? 1);
    },
    initialPageParam: 1,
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
import { server } from "@/tests/setup";
import { http, HttpResponse } from "msw";

it("displays the game when API returns 200", async () => {
  server.use(
    http.get("/v1/games/zelda-totk/", () => HttpResponse.json(fakeGame)),
  );
  renderWithProviders(<MyComponent slug="zelda-totk" />);
  expect(await screen.findByText("Tears of the Kingdom")).toBeInTheDocument();
});
```

Pour les tests d'erreur :

```ts
server.use(http.get("/v1/games/zelda-totk/", () => new HttpResponse(null, { status: 500 })));
```

## Anti-patterns

- **Créer un `useQuery` dans le composant** au lieu d'aller dans `packages/api-client/src/hooks/` → duplication, queryKeys inconsistants.
- **`fetch` direct** dans un composant → bypass de l'auth refresh + des types. Bloquant en review.
- **Ajouter un hook dans la factory sans l'exposer dans `queries.ts`** → le hook existe mais n'est pas accessible côté web. TypeScript ne râle pas.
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
3. `react-query` (cette skill) — ajouter le hook dans le bon fichier de `packages/api-client/src/hooks/`, l'exposer dans `apps/web/src/api/queries.ts`.
4. `new-component-web` ou route — consommer le hook.
5. `test-writer` — MSW + assertions sur les états (loading, success, error).
