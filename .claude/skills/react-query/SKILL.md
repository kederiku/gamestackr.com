---
name: react-query
description: Patterns TanStack Query dans le repo — hooks centralisés dans packages/api-client/src/hooks.ts (useQuery, useMutation, useInfiniteQuery), queryKeys tuple-style (`["games", "by-genre", id]`), cache manipulation via useQueryClient (invalidate, cancel, remove, setQueryData), optimistic updates, infinite queries (useGamesInfinite avec queryString sérialisé en queryKey). À utiliser quand l'utilisateur dit "ajoute un hook de query", "mutation pour…", "invalidate ce cache", "optimistic update", "infinite scroll", "prefetch", "stale time", "polling", "synchronise X après Y".
---

# TanStack Query — patterns du repo

`apps/web` + `apps/mobile` consomment l'API via des hooks centralisés dans **`packages/api-client/src/hooks.ts`** (factory partagée). Les composants utilisent ces hooks, **ne créent jamais leur propre `useQuery`** ad-hoc.

## Sources à connaître

| Fichier | Rôle |
|---|---|
| `packages/api-client/src/hooks.ts` | Tous les hooks API (`useMe`, `useGames`, `useGamesByGenre`, `useGamesInfinite`, mutations, etc.) |
| `packages/api-client/src/client.ts` | `apiFetch` (gère 401 + refresh auto) |
| `packages/api-client/src/auth.ts` | AuthAdapter (web cookies / mobile SecureStore) |
| `apps/web/src/api/queries.ts` | Re-export ciblé pour le web |
| `apps/web/src/main.tsx` | Setup `QueryClient` + `QueryClientProvider` |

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

**Cas particulier — `useGamesInfinite`** : le repo sérialise les params en `queryString` qui devient le 2e segment de queryKey (vu dans `37fc50a refactor(api-client): use serialized queryString as useGamesInfinite queryKey`) :

```ts
const queryString = new URLSearchParams(params).toString();
return useInfiniteQuery({
  queryKey: ["games-infinite", queryString],
  // ...
});
```

→ Une mutation de queryString = nouveau cache, pas de fusion accidentelle. Reproduire ce pattern si tu ajoutes un hook infinite avec params dynamiques.

## Ajouter un nouveau hook query

Dans `packages/api-client/src/hooks.ts` :

```ts
import { useQuery } from "@tanstack/react-query";
import type { components } from "@gamestackr/api-types";

import { apiFetch } from "./client";

type MyResource = components["schemas"]["MyResource"];

export function useMyResource(id: string) {
  return useQuery<MyResource>({
    queryKey: ["my-resource", id],
    queryFn: () => apiFetch<MyResource>(`/v1/my-resource/${id}/`),
    enabled: Boolean(id),                  // garde : pas de fetch tant que id est falsy
    staleTime: 5 * 60 * 1000,              // 5 min : la donnée ne change pas souvent
  });
}
```

Puis re-export depuis `apps/web/src/api/queries.ts` si on veut un alias court côté web. Côté mobile, importer directement depuis `@gamestackr/api-client`.

## Ajouter une mutation

```ts
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useUpdateMe() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateMePayload) =>
      apiFetch<Me>("/v1/me/", { method: "PATCH", body: JSON.stringify(input) }),

    onSuccess: (updated) => {
      qc.setQueryData(["me"], updated);                  // optimistic post-success
      qc.invalidateQueries({ queryKey: ["games"] });     // si la mutation impacte d'autres caches
    },
  });
}
```

## Patterns de cache après mutation

| Pattern | Quand |
|---|---|
| `qc.invalidateQueries({ queryKey: [...] })` | Cas par défaut. Marque stale + refetch si monté. **Le plus sûr.** |
| `qc.setQueryData([...], data)` | On connaît la nouvelle valeur exacte (mutation a renvoyé l'objet) → évite un round-trip. |
| `qc.removeQueries({ queryKey: [...] })` | Logout, suppression d'une ressource — purge totale. (Utilisé dans `useLogout` du repo.) |
| `qc.cancelQueries({ queryKey: [...] })` | Avant un optimistic update — éviter qu'un fetch en cours écrase le state optimistic. |

**Pattern d'optimistic update** (cf. `useLogout` dans `hooks.ts` qui fait `cancelQueries` + `removeQueries`) :

```ts
return useMutation({
  mutationFn: () => apiFetch("/v1/logout/", { method: "POST" }),

  onMutate: async () => {
    await qc.cancelQueries({ queryKey: ["me"] });
    const previous = qc.getQueryData<Me>(["me"]);
    qc.setQueryData(["me"], null);
    return { previous };                  // rollback context
  },

  onError: (_err, _input, context) => {
    qc.setQueryData(["me"], context?.previous);   // rollback si échec
  },

  onSettled: () => {
    qc.invalidateQueries({ queryKey: ["me"] });   // ressync au final
  },
});
```

## Infinite queries

```ts
import { useInfiniteQuery } from "@tanstack/react-query";

export function useGamesInfinite(params: GamesParams) {
  const queryString = new URLSearchParams(params).toString();

  return useInfiniteQuery({
    queryKey: ["games-infinite", queryString],
    queryFn: ({ pageParam = 1 }) =>
      apiFetch<Paginated<Game>>(`/v1/games/?page=${pageParam}&${queryString}`),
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

Pour le trigger viewport-bound : `useInfiniteScroll` (dans `src/lib/`) — déjà câblé pour ça. Ne pas réécrire.

## staleTime — calibration

| Donnée | `staleTime` conseillé |
|---|---|
| User courant (`useMe`) | `1-5 min` (peu de changements, mais token peut expirer) |
| Catalogue jeu (read-mostly) | `5-30 min` |
| Listes paginées | `1-5 min` |
| Donnée en quasi temps réel (notifications) | `0` ou polling avec `refetchInterval` |
| Donnée 100% immutable côté serveur | `Infinity` + invalidation manuelle aux events qui la modifient |

**Default global** : `0` (toujours stale). À surclasser dans le hook si on veut éviter des re-fetches inutiles.

**Évite `staleTime: Infinity`** sauf si tu sais où invalider. Sinon, ton user voit de la donnée obsolète sans recours.

## Polling / refresh périodique

```ts
useQuery({
  queryKey: ["job", id, "status"],
  queryFn: () => apiFetch(`/v1/jobs/${id}/`),
  refetchInterval: (q) => q.state.data?.status === "done" ? false : 2000,
});
```

À utiliser parcimonieusement (coût réseau + serveur).

## Prefetching

Précharger une route au hover d'un lien :

```ts
const qc = useQueryClient();

<Link
  to={`/games/${slug}`}
  onMouseEnter={() => qc.prefetchQuery({
    queryKey: ["game", slug],
    queryFn: () => apiFetch(`/v1/games/${slug}/`),
  })}
>
```

Couplé au lazy route + prefetch du chunk = UX très snappy. À doser pour ne pas générer du trafic excessif.

## Tests — MSW intercepte tout

Les tests web utilisent MSW (handlers dans `src/tests/` / `src/tests/setup.ts`). **Pas de mock manuel** de `apiFetch` ou des hooks.

```tsx
// src/tests/components/MyComponent.test.tsx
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

- **Créer un `useQuery` dans le composant** au lieu d'aller dans `packages/api-client/src/hooks.ts` → duplication, queryKeys inconsistants.
- **`fetch` direct** dans un composant → bypass de l'auth refresh + des types. Bloquant en review.
- **queryKey non sérialisable** (`new Date()`, objet avec fonctions) → React Query ne peut pas l'identifier proprement. Utiliser des primitives ou objets simples.
- **Mutation sans `onSuccess` / `invalidate`** → le cache reste périmé, l'UI ment.
- **`enabled: !!user`** dans un hook qui retourne `data: undefined` non géré côté composant → crash potentiel. Toujours guarder le rendering.
- **`staleTime: Infinity` partout** : "pour éviter les fetches" → tu casseras la fraîcheur silencieusement, et un bug ultra-pénible à debug.
- **Optimistic update sans rollback** (`onError`) → si l'API échoue, l'UI ment durablement.
- **`refetchOnWindowFocus: false` globalement** → tu perds le "re-sync quand l'user revient" qui est très utile. Désactiver au cas-par-cas si vraiment problématique.
- **`useQueries`** pour 50 ressources en parallèle → préférer un endpoint qui les renvoie en batch (cf. agent `api-architect` pour designer ça côté API).

## Réfléchir avant d'ajouter

- "Le user veut voir la donnée fraîche après son action" → `invalidateQueries` derrière la mutation.
- "Le user attend une réponse instantanée alors que c'est lent" → optimistic update avec rollback.
- "Les données sont liées entre elles (l'une dépend de l'autre)" → cascader avec `enabled: !!firstQuery.data` et la 2e queryKey qui utilise le résultat de la 1ère.

## Enchaînement typique

1. `new-endpoint` — créer l'endpoint API.
2. `gen-types` — exposer les types.
3. `react-query` (cette skill) — ajouter le hook dans `packages/api-client/`.
4. `new-component-web` ou route — consommer le hook.
5. `test-writer` — MSW + assertions sur les états (loading, success, error).
