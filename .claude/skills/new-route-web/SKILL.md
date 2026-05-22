---
name: new-route-web
description: Ajoute une nouvelle route React Router 7 dans apps/web (router centralisé dans src/router.tsx avec lazy loading), avec layout adéquat (protégée ou publique), data loading via TanStack Query, et test miroir. À utiliser quand l'utilisateur dit "ajoute une page", "nouvelle route", "écran /<chemin>", ou décrit un nouvel URL à exposer côté web.
---

# Ajouter une route web (React Router 7)

`apps/web` utilise React Router 7 **avec un router centralisé dans `src/router.tsx`** (`createBrowserRouter`), **pas en mode file-based**. Les composants vivent dans `src/routes/`, mais leur câblage est explicite dans `router.tsx` avec un helper `lazyDefault` pour le code-splitting.

## Architecture du router

```ts
// apps/web/src/router.tsx (extrait)
const lazyDefault = (loader: () => Promise<{ default: React.ComponentType }>) => async () => ({
  Component: (await loader()).default,
});

export const router = createBrowserRouter([
  {
    path: "/login",
    lazy: lazyDefault(() => import("@/routes/login")),
    errorElement: <RouteError />,
  },
  {
    Component: AppLayout,                            // shell global : Header + Outlet + Footer + Toaster
    errorElement: <RouteError />,                    // capture les erreurs au render et le fail des chunks lazy
    children: [
      { index: true, lazy: lazyDefault(() => import("@/routes/home")) },
      { path: "games/:slug", lazy: lazyDefault(() => import("@/routes/games.$slug")) },
      // ... routes publiques
      {
        Component: ProtectedRoute,                   // garde d'auth
        children: [
          { path: "profile", lazy: lazyDefault(() => import("@/routes/profile")) },
          // ... routes protégées
        ],
      },
    ],
  },
]);
```

**Conventions de naming des fichiers `src/routes/`** (uniquement pour la lisibilité — ce sont des noms de fichiers, pas une convention de routing) :

| Pattern de fichier | Câblé dans le router à… |
|---|---|
| `home.tsx`, `browse.tsx`, `login.tsx`, `not-found.tsx` | route correspondante |
| `games.$slug.tsx` | `path: "games/:slug"` |
| `playlists.$id.videos.$youtubeId.tsx` | `path: "playlists/:id/videos/:youtubeId"` |
| `_layout.tsx` | `Component: AppLayout` (shell) |
| `_protected.tsx` | `Component: ProtectedRoute` (garde d'auth) |

Toujours **lire `apps/web/src/router.tsx` en entier** avant d'ajouter une route — pour caler le pattern (lazy, errorElement, groupement protégé) et choisir le bon endroit dans l'arbre.

## Étapes

### 1. Cadrer

- **URL** : pattern exact, avec params si dynamique.
- **Protégée ou publique ?** (auth requise → enfant de `_protected.tsx`).
- **Données** : quel(s) endpoint(s) appelés, via quels hooks (`useGames`, `useMe`…) ?
- **Layout** : header sticky du site ou layout custom (lightbox, plein écran…) ?
- **Meta** : titre de la page (`useDocumentMeta` dans `src/lib/`).

### 2. Créer le fichier route

```tsx
// src/routes/<pattern>.tsx
import { useParams } from "react-router";
import { useGame } from "@/api/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";
import { cn } from "@/lib/cn";

export default function GameDetailRoute() {
  const { slug } = useParams<{ slug: string }>();
  const { data, isLoading, error } = useGame(slug!);

  useDocumentMeta({ title: data?.title ?? "Jeu" });

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState error={error} />;
  if (!data) return <NotFound />;

  return (
    <main className={cn("mx-auto max-w-6xl px-4 py-8")}>
      {/* ... */}
    </main>
  );
}
```

Points clés :
- **Default export** d'un composant React (convention file-based).
- **`useParams`** typé avec un generic, et `!` après si tu sais que le param existe (vérifié par le routing).
- **Hooks de `@gamestackr/api-client`** via `@/api/queries`, jamais `fetch` direct.
- **États loading / error / empty** explicites — pas de page blanche.
- **`useDocumentMeta`** pour le `<title>` et meta OG (cf. `src/lib/useDocumentMeta.ts`).
- **`cn()`** pour merger les classes.

### 3. Câbler dans le router — étape obligatoire

Le fichier composant ne suffit PAS. Il faut ajouter une entrée explicite dans `apps/web/src/router.tsx` :

```ts
// Route publique
{ path: "<segment>", lazy: lazyDefault(() => import("@/routes/<fichier>")) },

// Route protégée → ajouter dans le sous-arbre `Component: ProtectedRoute`
{ path: "<segment>", lazy: lazyDefault(() => import("@/routes/<fichier>")) },

// Nested params (cf. playlists.$id.videos.$youtubeId.tsx)
{ path: "<parent>/:id/<child>/:slug", lazy: lazyDefault(() => import("@/routes/<fichier>")) },
```

**Default export obligatoire** dans le fichier route — `lazyDefault` extrait `.default` du module dynamiquement importé.

Si la route a un layout spécifique (lightbox plein écran sans Header), ne pas la mettre comme enfant de `AppLayout` — la déclarer à côté (cf. `/login` qui n'a pas de Header).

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
import { renderWithProviders } from "@/tests/utils";   // helper si présent — sinon copier le pattern d'un test voisin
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
- **SSR / 404 sur refresh prod** : géré par le `.htaccess` SPA copié par `make deploy-web`. Si tu testes en `make web-preview`, le serveur Vite preview gère déjà ça.
- **Title `<title>` non mis à jour** : `useDocumentMeta` doit être appelé inconditionnellement (pas dans une branche du render).
