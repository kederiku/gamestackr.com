---
name: react-router-v7
description: Patterns React Router 7 dans apps/web — router centralisé (createBrowserRouter) avec lazy loading via helper `lazyDefault`, navigation programmatique (useNavigate / Link / Navigate), params typés (useParams + generic), search params, error boundaries (RouteError), redirects auth, NavLink + état actif. À utiliser quand l'utilisateur dit "router", "navigate vers X", "comment lier ces pages", "redirect", "params d'URL", "search params", "lazy load une route", "error boundary route", ou modifie `src/router.tsx`.
---

# React Router 7 — patterns du repo

`apps/web` utilise React Router 7 avec un **router centralisé** (`createBrowserRouter`) configuré dans `apps/web/src/router.tsx`. **Pas de file-based routing**. Toutes les routes sont déclarées explicitement, avec lazy loading systématique sauf shell.

## Sources à connaître

| Fichier | Rôle |
|---|---|
| `apps/web/src/router.tsx` | Configuration centrale (`createBrowserRouter`, helper `lazyDefault`) |
| `apps/web/src/routes/_layout.tsx` | Shell global : Header + `<Outlet />` + Footer + Toaster |
| `apps/web/src/routes/_protected.tsx` | Garde d'auth (redirige vers `/login?from=…` si pas authentifié) |
| `apps/web/src/routes/not-found.tsx` | 404 |
| `apps/web/src/components/RouteError.tsx` | Error boundary partagé (utilisé comme `errorElement`) |
| `apps/web/src/main.tsx` | `<RouterProvider router={router} />` |

## Patterns clés

### 1. Lazy loading systématique (sauf shell)

```ts
const lazyDefault = (loader: () => Promise<{ default: React.ComponentType }>) => async () => ({
  Component: (await loader()).default,
});

{ path: "browse", lazy: lazyDefault(() => import("@/routes/browse")) }
```

**Default export obligatoire** dans le fichier route — `lazyDefault` extrait `.default` du module. Si tu as un `export function MyRoute()`, ça ne fonctionnera pas avec ce helper.

Exception : **shell + auth gates** restent eager (`_layout`, `_protected`, `login`) — toujours montés.

### 2. Lecture des params d'URL

```tsx
import { useParams } from "react-router";

export default function GameDetailRoute() {
  const { slug } = useParams<{ slug: string }>();
  // `slug` est typé `string | undefined` — Router 7 ne sait pas si le param est vraiment fourni
  if (!slug) return null;             // garde explicite
  // ou : invariant(slug, "slug param required") si le helper existe
  // ...
}
```

Pour les **nested params** (`/playlists/:id/videos/:youtubeId`) :

```tsx
const { id, youtubeId } = useParams<{ id: string; youtubeId: string }>();
```

### 3. Search params (?q=&page=2)

```tsx
import { useSearchParams } from "react-router";

const [searchParams, setSearchParams] = useSearchParams();
const query = searchParams.get("q") ?? "";
const page = Number(searchParams.get("page") ?? 1);

// Mettre à jour (déclenche une nav, sans recharger la page)
setSearchParams({ q: newQuery, page: String(newPage) });

// Ou en préservant les autres params :
setSearchParams(prev => {
  const next = new URLSearchParams(prev);
  next.set("q", newQuery);
  return next;
});
```

Pour les filtres complexes (browse, search), le repo a des hooks dédiés : `useBrowseFilters`, `useStudiosFilter`, `useFranchisesFilter` dans `src/lib/`. **Réutiliser** plutôt que réimplémenter la sérialisation URL ↔ state.

### 4. Navigation programmatique

```tsx
import { useNavigate, Link, NavLink, Navigate } from "react-router";

// Imperatif : après une mutation
const navigate = useNavigate();
await loginMutation.mutateAsync(creds);
navigate("/", { replace: true });   // replace : pas d'entrée history (évite back vers /login)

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
- `navigate(...)` dans les callbacks async ou conditionnels ; `<Navigate />` au render initial.

### 5. Redirection après auth

Quand un utilisateur non-authentifié arrive sur une route protégée :

```tsx
// _protected.tsx (extrait du pattern)
import { Navigate, useLocation } from "react-router";

if (!isAuthenticated) {
  return <Navigate to={`/login?from=${encodeURIComponent(location.pathname)}`} replace />;
}
```

Côté `/login`, après succès : lire `?from=…` et naviguer dessus :

```tsx
const [params] = useSearchParams();
const from = params.get("from") ?? "/";
// après login success :
navigate(from, { replace: true });
```

### 6. Error boundaries

Chaque branche du router a un `errorElement`. Le repo utilise `<RouteError />` partagé (`src/components/RouteError.tsx`). Il capture :
- Erreurs au render des routes enfants.
- Erreurs de chargement des chunks lazy (network fail, build invalide).
- `throw` explicite dans un loader/action (si on en utilisait).

**Pattern important du repo** : `errorElement` est attaché au `Component: AppLayout` (le shell), pas seulement aux enfants. Si une route enfant explose, `AppLayout` reste monté (Header + Footer + Toaster) et seul l'`<Outlet>` est remplacé par `RouteError`. Sans ça, arbre démonté depuis le shell → page blanche.

```tsx
{
  Component: AppLayout,
  errorElement: <RouteError />,   // ← clé pour ne pas démonter le shell
  children: [...],
}
```

### 7. Outlet + composition

Le pattern shell est :

```tsx
// _layout.tsx
import { Outlet } from "react-router";

export default function AppLayout() {
  return (
    <>
      <Header />
      <main>
        <Outlet />          {/* la route enfant est rendue ici */}
      </main>
      <Footer />
      <Toaster />
    </>
  );
}
```

Pour un layout secondaire (ex. profil avec sidebar), créer un sous-layout et l'utiliser comme `Component:` d'un sous-arbre avec ses propres enfants.

### 8. Code splitting & preload

Lazy = chunk séparé par route. Pour précharger une route (UX, ex. hover sur un lien) :

```tsx
// Pas de helper natif Router 7, à faire à la main avec un dynamic import
const handleMouseEnter = () => import("@/routes/games.$slug");
<Link to={`/games/${slug}`} onMouseEnter={handleMouseEnter}>...</Link>
```

À n'utiliser que sur les liens à très haute conversion (hero CTA). Sinon, le lazy par-défaut suffit.

## Anti-patterns à signaler / éviter

- **`window.location.href = ...`** pour naviguer dans l'app → full page reload, perte de state, casse les transitions. Utiliser `navigate(...)` ou `<Link>`.
- **Param non vérifié** (`useParams().slug.toLowerCase()`) → crash si le param est manquant. Toujours guard.
- **Lazy route sans default export** → crash au render avec un message peu clair.
- **`<a href="/foo">`** pour une route interne → full reload.
- **Loaders / actions** (`loader: …`, `action: …`) : le repo **n'en utilise pas** actuellement (data via TanStack Query dans le composant). Ne pas en introduire sans accord — c'est un changement d'archi (state serveur dans le router au lieu de React Query).
- **Imbriquer le `BrowserRouter` à la main** : non, `RouterProvider` + config centralisée uniquement.
- **Plusieurs `errorElement` redondants** dans un sous-arbre simple : laisser celui du shell suffit dans 90 % des cas.
- **`useNavigate()` en dehors d'un composant** : ne marche pas. Pour naviguer depuis un store ou un service, exposer une fonction qui prend `navigate` en paramètre.

## Tester une route

Cf. agent `test-writer` + skill `new-route-web`. Pour rappel :
- Test miroir dans `src/tests/routes/<nom>.test.tsx`.
- Wrapper avec un `createMemoryRouter` ou `MemoryRouter` + `RouterProvider` selon la helper du repo (`renderWithProviders` si présent).
- MSW pour mocker les appels API.

## Enchaînement typique

1. `new-route-web` — créer le fichier + câbler dans router.tsx.
2. `react-router-v7` (cette skill) — patterns ciblés (params, nav, errors).
3. `new-component-web` — extraire les sous-composants.
4. `seo` — meta tags + canonical via `useDocumentMeta`.
5. `test-writer` — couvrir.
