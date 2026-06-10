---
name: react-router-v7
description: Patterns React Router 7 framework mode dans apps/web — config dans routes.ts + root.tsx, loaders SSR, export meta, navigation programmatique (useNavigate / Link / Navigate), params typés (useParams + generic), search params, error boundaries (ErrorBoundary export), redirects auth, NavLink + état actif. À utiliser quand l'utilisateur dit "router", "navigate vers X", "comment lier ces pages", "redirect", "params d'URL", "search params", "loader SSR", "error boundary route", ou modifie src/routes.ts.
---

# React Router 7 — patterns du repo (framework mode)

`apps/web` utilise React Router 7 en **framework mode** (`@react-router/dev`, `ssr: true`). Les routes sont déclarées dans `src/routes.ts` ; le document racine est `src/root.tsx`. Il n'existe plus de `src/router.tsx` ni de `src/main.tsx`.

## Sources à connaître

| Fichier | Rôle |
|---|---|
| `apps/web/src/routes.ts` | Configuration des routes (`route()`/`index()`/`layout()`) |
| `apps/web/src/root.tsx` | Document HTML racine : `Layout` + `QueryClientProvider` + `meta` defaults |
| `apps/web/src/routes/_layout.tsx` | Shell global : Header + `<Outlet />` + Footer + Toaster |
| `apps/web/src/routes/_protected.tsx` | Garde d'auth (redirige vers `/login?next=…` si pas authentifié) |
| `apps/web/src/routes/not-found.tsx` | 404 |
| `apps/web/src/components/RouteError.tsx` | Error boundary partagé (utilisé comme `export ErrorBoundary`) |

## Patterns clés

### 1. Déclarer une route

```ts
// src/routes.ts
import { index, layout, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  route("login", "routes/login.tsx"),                 // hors layout app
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

**Default export obligatoire** dans chaque fichier route. Pas de helper `lazyDefault` — le framework analyse les exports statiquement pour le prerender.

### 2. Loader SSR

Les loaders s'exécutent côté serveur à chaque requête (et côté client lors des navigations). Ils alimentent `loaderData` dans le composant via `Route.ComponentProps`.

```tsx
// src/routes/games.$slug.tsx
import type { Route } from "./+types/games.$slug";
import { prefetchDetail } from "@/lib/routeData";

export async function loader({ params }: Route.LoaderArgs) {
  const { data, dehydratedState } = await prefetchDetail("games", "games", params.slug);
  return { game: data, dehydratedState };
}

export default function GameDetailRoute({ loaderData }: Route.ComponentProps) {
  // loaderData.game disponible synchronement au premier render
}
```

`ssrFetch` (dans `routeData.ts`) est le fetcher des loaders : cache mémoire SSR (TTL 5 min) + token first-party (`X-Render-Token`). Ne pas utiliser `apiFetch` dans les loaders.

### 3. Export meta (head de route)

```tsx
import { pageMeta } from "@/lib/routeMeta";
import type { Route } from "./+types/games.$slug";

export function meta({ data }: Route.MetaArgs) {
  return pageMeta({
    title: data?.game?.name,
    description: data?.game?.summary,
    canonical: `https://gamestackr.com/games/${data?.game?.slug}`,
    ogType: "article",
  });
}
```

- Le `meta` export **remplace** entièrement le meta parent (pas de merge). `pageMeta` émet toujours l'ensemble complet.
- Rendu via `<Meta />` dans `root.tsx` → title/OG/canonical dans le HTML statique, lisible des crawlers sans JS.
- `root.tsx` exporte un `meta()` par défaut (fallback quand la route n'en a pas).

### 4. Lecture des params d'URL

```tsx
import { useParams } from "react-router";

export default function GameDetailRoute() {
  const { slug } = useParams<{ slug: string }>();
  if (!slug) return null;   // garde explicite
}
```

Pour les **nested params** (`/playlists/:id/videos/:youtubeId`) :

```tsx
const { id, youtubeId } = useParams<{ id: string; youtubeId: string }>();
```

### 5. Search params (?q=&page=2)

```tsx
import { useSearchParams } from "react-router";

const [searchParams, setSearchParams] = useSearchParams();
const query = searchParams.get("q") ?? "";
const page = Number(searchParams.get("page") ?? 1);

// Mettre à jour (déclenche une nav, sans recharger la page)
setSearchParams({ q: newQuery, page: String(newPage) });

// En préservant les autres params :
setSearchParams(prev => {
  const next = new URLSearchParams(prev);
  next.set("q", newQuery);
  return next;
});
```

Pour les filtres complexes, réutiliser les hooks dédiés de `src/lib/` : `useBrowseFilters` (browse) et `useTaxonomyIndexFilter` (hubs studios/franchises — le hub genres utilise le rendu pills de `TaxonomyIndexPage`).

### 6. Navigation programmatique

```tsx
import { useNavigate, Link, NavLink, Navigate } from "react-router";

// Impératif : après une mutation
const navigate = useNavigate();
await loginMutation.mutateAsync(creds);
navigate("/", { replace: true });

// Déclaratif dans le render
return <Navigate to="/login" replace />;

// Lien simple
<Link to={`/games/${game.slug}`}>{game.name}</Link>

// Lien avec état actif (header, sidebar, breadcrumbs)
<NavLink to="/browse" className={({ isActive }) => cn("...", isActive && "text-accent")} />
```

**Conventions du repo** :
- Toujours préférer `<Link>` à `<a href>` pour les routes internes (sinon full page reload).
- `<a href>` réservé aux URLs externes (avec `target="_blank" rel="noopener noreferrer"`).
- `navigate(...)` dans les callbacks async ; `<Navigate />` au render initial.

### 7. Redirection après auth

Le param du repo est **`next`** (search préservé) :

```tsx
// _protected.tsx
import { Navigate, useLocation } from "react-router";

if (!isAuthenticated) {
  const next = encodeURIComponent(location.pathname + location.search);
  return <Navigate to={`/login?next=${next}`} replace />;
}
```

Côté `/login`, après succès — **toujours valider via la garde `safeNext`** (définie dans `login.tsx` / `register.tsx`, anti open-redirect : rejette les valeurs absolues type `//attacker.com`) :

```tsx
const [searchParams] = useSearchParams();
const next = safeNext(searchParams.get("next"));   // jamais naviguer vers un next non validé
navigate(next, { replace: true });
```

### 8. Error boundaries

Chaque route peut exporter un `ErrorBoundary`. Le repo utilise `<RouteError />` partagé (`src/components/RouteError.tsx`) :

```tsx
export { RouteError as ErrorBoundary } from "@/components/RouteError";
```

`root.tsx` exporte un `ErrorBoundary` racine qui capture tout ce qui remonte non intercepté. Pour les routes enfants du layout, l'`ErrorBoundary` attaché au layout maintient le shell (Header + Footer + Toaster) monté même si la route explose.

### 9. Outlet + composition

```tsx
// _layout.tsx
import { Outlet } from "react-router";

export default function AppLayout() {
  return (
    <>
      <Header />
      <main><Outlet /></main>
      <Footer />
      <Toaster />
    </>
  );
}
```

Pour un layout secondaire (ex. profil avec sidebar), créer un fichier de layout dédié et l'utiliser comme `layout(...)` dans `routes.ts`.

### 10. Code splitting & preload

Le framework génère automatiquement des chunks par route. Pour précharger au hover :

```tsx
const handleMouseEnter = () => import("@/routes/games.$slug");
<Link to={`/games/${slug}`} onMouseEnter={handleMouseEnter}>...</Link>
```

À n'utiliser que sur les liens à très haute conversion (hero CTA). Sinon, le splitting automatique suffit.

## Anti-patterns à signaler / éviter

- **`window.location.href = ...`** pour naviguer dans l'app → full reload, perte de state. Utiliser `navigate(...)` ou `<Link>`.
- **Param non vérifié** (`useParams().slug.toLowerCase()`) → crash si param manquant. Toujours garder.
- **`<a href="/foo">`** pour une route interne → full reload.
- **`apiFetch` dans un loader** → utiliser `ssrFetch` (routeData.ts) qui gère le cache SSR + token first-party.
- **`useNavigate()` en dehors d'un composant** → ne marche pas. Exposer une fonction qui prend `navigate` en paramètre.
- **Plusieurs `ErrorBoundary` redondants** dans un sous-arbre simple → laisser celui du layout suffit dans 90% des cas.

## Tester une route

Cf. agent `test-writer` + skill `new-route-web`. Rappel :
- Test dans `src/tests/routes/<nom>.test.tsx` (par route ou par flux).
- Helpers réels de `src/tests/utils.tsx` : `renderRoute` (router mémoire + QueryClient, errorElement/ErrorBoundary inclus — n'exécute pas les loaders) pour les routes, `withQueryClientAndRouter` pour un composant isolé qui contient des `<Link>`.
- MSW pour mocker les appels API.

## Enchaînement typique

1. `new-route-web` — créer le fichier + déclarer dans routes.ts.
2. `react-router-v7` (cette skill) — patterns ciblés (params, nav, loader, errors).
3. `new-component-web` — extraire les sous-composants.
4. `seo` — meta export + canonical + JSON-LD via `pageMeta`.
5. `test-writer` — couvrir.
