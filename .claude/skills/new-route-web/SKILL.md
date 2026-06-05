---
name: new-route-web
description: Ajoute une nouvelle route React Router 7 dans apps/web (framework mode SSR, routes déclarées dans src/routes.ts), avec layout adéquat (protégée ou publique), data loading via loader SSR + TanStack Query, et test miroir. À utiliser quand l'utilisateur dit "ajoute une page", "nouvelle route", "écran /<chemin>", ou décrit un nouvel URL à exposer côté web.
---

# Ajouter une route web (React Router 7 framework mode)

`apps/web` utilise React Router 7 en **framework mode** (`ssr: true`) — SSR à la demande. Les routes sont déclarées dans `src/routes.ts` via `route()`/`index()`/`layout()`. Le document racine est `src/root.tsx`. Il n'existe plus de `src/router.tsx` ni de `src/main.tsx`.

## Architecture

```
src/routes.ts        → déclaration de toutes les routes (route/index/layout)
src/root.tsx         → document HTML racine (Layout + QueryClientProvider + meta defaults)
src/routes/          → fichiers de route (export default + loader/meta optionnels)
```

Extrait de `src/routes.ts` :

```ts
import { index, layout, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  route("login", "routes/login.tsx"),
  layout("routes/_layout.tsx", [
    index("routes/home.tsx"),
    route("games/:slug", "routes/games.$slug.tsx"),
    layout("routes/_protected.tsx", [
      route("profile", "routes/profile.tsx"),
    ]),
    route("*", "routes/not-found.tsx"),
  ]),
] satisfies RouteConfig;
```

**Conventions de naming des fichiers `src/routes/`** :

| Pattern de fichier | Pattern de route déclaré dans `routes.ts` |
|---|---|
| `home.tsx`, `browse.tsx`, `login.tsx`, `not-found.tsx` | `index(...)` ou `route("segment", ...)` |
| `games.$slug.tsx` | `route("games/:slug", ...)` |
| `playlists.$id.videos.$youtubeId.tsx` | `route("playlists/:id/videos/:youtubeId", ...)` |
| `_layout.tsx` | `layout(...)` shell global (Header/Footer/Toaster) |
| `_protected.tsx` | `layout(...)` garde d'auth |

Toujours **lire `apps/web/src/routes.ts` en entier** avant d'ajouter une route — pour choisir le bon endroit dans l'arbre (layout, protected, racine).

## Étapes

### 1. Cadrer

- **URL** : pattern exact, avec params si dynamique.
- **Protégée ou publique ?** (auth requise → enfant du layout `_protected.tsx`).
- **Données** : quel(s) endpoint(s) ? SSR via `loader` si la page doit être indexable ; sinon hooks seuls.
- **Layout** : shell global ou layout custom (ex. `/login` est hors `_layout.tsx`).
- **Head** : export `meta` + `pageMeta` pour toute route indexable.

### 2. Créer le fichier route

**Route publique indexable** (avec loader SSR + meta) :

```tsx
// src/routes/games.$slug.tsx
import { HydrationBoundary } from "@tanstack/react-query";
import { useParams } from "react-router";
import { useGame } from "@/api/queries";
import { prefetchDetail } from "@/lib/routeData";
import { pageMeta } from "@/lib/routeMeta";
import type { Route } from "./+types/games.$slug";

export async function loader({ params }: Route.LoaderArgs) {
  const { data, dehydratedState } = await prefetchDetail("games", "games", params.slug);
  return { game: data, dehydratedState };
}

export function meta({ data }: Route.MetaArgs) {
  return pageMeta({
    title: data?.game?.name ?? "Jeu",
    description: data?.game?.summary ?? "",
    canonical: `https://gamestackr.com/games/${data?.game?.slug ?? ""}`,
  });
}

export default function GameDetailRoute({ loaderData }: Route.ComponentProps) {
  const { slug } = useParams<{ slug: string }>();
  const { data, isLoading } = useGame(slug!);

  if (isLoading) return <LoadingState />;
  if (!data) return <NotFound />;

  return (
    <HydrationBoundary state={loaderData.dehydratedState}>
      <main className="mx-auto max-w-6xl px-4 py-8">
        {/* ... */}
      </main>
    </HydrationBoundary>
  );
}
```

**Route publique simple** (sans loader, meta optionnel) :

```tsx
// src/routes/browse.tsx
import { pageMeta } from "@/lib/routeMeta";

export function meta() {
  return pageMeta({ title: "Catalogue", description: "Explorez..." });
}

export default function BrowseRoute() {
  // données via hooks TanStack Query côté client
  return <main>...</main>;
}
```

Points clés :
- **Default export** obligatoire (le framework monte ce composant).
- **`export loader`** pour les routes indexables — fournit des données SSR aux crawlers.
- **`export meta`** pour le head (title/description/OG/canonical/JSON-LD) — rendu serveur, visible sans JS. Construire via `pageMeta` (`src/lib/routeMeta.ts`).
- **Hooks de `@gamestackr/api-client`** via `@/api/queries`, jamais `fetch` direct.
- **États loading / error / empty** explicites — pas de page blanche.
- **`cn()`** pour merger les classes Tailwind.

### 3. Déclarer dans `src/routes.ts` — étape obligatoire

Le fichier composant ne suffit pas. Il faut ajouter une ligne dans `src/routes.ts` :

```ts
// Route publique dans le layout global
route("mon-segment", "routes/mon-segment.tsx"),

// Route publique hors layout (ex. auth)
route("verify", "routes/verify.tsx"),   // au niveau racine du tableau

// Route protégée → l'imbriquer dans le layout("routes/_protected.tsx", [...])
route("settings", "routes/settings.tsx"),

// Paramètre dynamique
route("creators/:slug", "routes/creators.$slug.tsx"),

// Index (route "/" du layout parent)
index("routes/home.tsx"),
```

Si la route a un layout custom (plein écran sans Header), la déclarer hors du `layout("routes/_layout.tsx", [...])` — comme `/login`.

### 4. Designer la page (cf. agent `designer`)

- Hiérarchie typo : `h-display-xl` titre, `eyebrow` label, `text-meta` métadonnées.
- Surfaces : `bg-bg` → `bg-bg-card` selon niveau.
- A11y : titres `<h1>`, focus visible, états vides annoncés (`role="status"`).

### 5. Tests

**Localisation : structure miroir dans `src/tests/routes/`**, jamais côte-à-côte du fichier route.

| Source | Test |
|---|---|
| `src/routes/games.$slug.tsx` | `src/tests/routes/games.$slug.test.tsx` |
| `src/routes/_protected.tsx` | `src/tests/routes/_protected.test.tsx` |

```tsx
// src/tests/routes/games.$slug.test.tsx
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/tests/utils";
import GameDetailRoute from "@/routes/games.$slug";

describe("/games/:slug", () => {
  it("renders the game title", async () => {
    // MSW intercepte /v1/games/:slug et renvoie la fixture
    renderWithProviders(<GameDetailRoute />, { route: "/games/zelda-totk" });
    expect(await screen.findByRole("heading", { name: /tears of the kingdom/i }))
      .toBeInTheDocument();
  });

  it("shows the error state on 5xx", async () => { /* ... */ });
  it("shows the not-found state on 404", async () => { /* ... */ });
});
```

**Test d'intégration** si la route interagit avec d'autres (navigation, store croisé) :

```
src/tests/integration/<feature>.test.tsx
```

Voir un test existant dans `src/tests/routes/` pour caler le style avant d'en écrire un nouveau.

### 6. Validation

```bash
make web-typecheck
make web-test
make web-start                 # tester manuellement le golden path
```

Naviguer vers la nouvelle URL, vérifier loading → success → error (forcer un 500 dans MSW dev si besoin).

## Pièges

- **Param non décodé** : `useParams` renvoie les segments URL-décodés, mais à toi de gérer le cas où le param contient des caractères qui cassent l'API.
- **Redirect après login** : si la route est protégée, `_protected.tsx` gère déjà la redirection vers `/login?from=<path>`. Ne pas réimplémenter.
- **Prod = app Node SSR/Passenger** : le routing est géré par `server.mjs` + Passenger (plus de `.htaccess` SPA). Si la route répond 404 en prod, vérifier l'app Node cPanel (startup file `server.mjs`, env `RENDER_BYPASS_TOKEN`, restart Passenger). Cf. `deploy/o2switch/README-web-ssr.md`.
- **`meta` export REMPLACE le parent** (pas de merge) — `pageMeta` émet toujours l'ensemble complet (title + description + OG + Twitter). Ne pas retourner un tableau partiel.
- **`loaderData` uniquement côté serveur** : ne pas accéder à `loaderData` depuis un hook client — passer via `HydrationBoundary` + `useQuery`.
