---
name: new-component-web
description: Scaffold un nouveau composant React dans apps/web/src/components/ avec son test miroir dans src/tests/components/ (Vitest + RTL), en respectant les conventions du design system et de cn(). À utiliser quand l'utilisateur dit "ajoute un composant <Nom>", "crée un component pour X", "nouveau component web".
argument-hint: "[NomComposant]"
allowed-tools: Bash(make web-typecheck), Bash(pnpm --filter web test *)
---

# Scaffold d'un composant React web

`apps/web` a une convention stricte : composants à plat ou groupés thématiquement dans `src/components/`, tests miroir dans `src/tests/components/`. Le design system (DESIGN_TOKENS.md + Tailwind 4) impose des classes via tokens, pas de hexa hardcodé.

## 1. Cadrer

- **Nom** : PascalCase (`Carousel`, `GameImage`, `PlaylistAccordion`).
- **Localisation** : plat (`src/components/<Nom>.tsx`) ou sous-dossier thématique (`src/components/game-detail/<Nom>.tsx`, `src/components/browse/<Nom>.tsx`, `src/components/studio/<Nom>.tsx`, etc. — vérifier les sous-dossiers existants avec `ls apps/web/src/components/`).
- **Props attendues** : typer strictement, exposer une `interface <Nom>Props`.
- **Réutilisé où ?** : si une seule fois, peut-être inline dans son consumer plutôt qu'un composant à part.
- **State** : aucun si possible (composant présentationnel). State client = `useState`, state serveur = hook de `@gamestackr/api-client`, jamais `fetch` direct.

## 2. Composant — squelette type

```tsx
// apps/web/src/components/<Nom>.tsx
import { cn } from "@/lib/cn";

interface <Nom>Props {
  className?: string;
  // ... autres props typées strict
}

export function <Nom>({ className, ...rest }: <Nom>Props) {
  return (
    <div className={cn("bg-bg-card rounded-card p-4", className)}>
      {/* ... */}
    </div>
  );
}
```

Règles :
- **Toujours `className` prop** + `cn(...)` pour permettre l'override ciblé par le parent.
- **Pas d'`any`** dans les props.
- **`export function`** plutôt que `export default` — conforme aux composants existants (`Carousel`, `Chip`, `Header`, etc.). Vérifier sur un voisin pour confirmer.
- **Pas d'inline `style={{ ... }}`** sauf valeur dynamique justifiée.
- **A11y** : `role` quand le markup n'est pas sémantique, `aria-label` sur les boutons icône nus, `aria-hidden` sur les éléments purement décoratifs.
- **Pas de hex hardcodé** : aucun `#xxx` ni `rgb(...)`. Si un token manque → skill `add-design-token`.

## 3. Test miroir — obligatoire (convention systématique du repo)

```tsx
// apps/web/src/tests/components/<Nom>.test.tsx
import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";

import { <Nom> } from "@/components/<Nom>";

describe("<Nom>", () => {
  it("renders the expected content", () => {
    render(<<Nom> />);
    expect(screen.getByRole("...")).toBeInTheDocument();
  });

  it("forwards className", () => {
    const { container } = render(<<Nom> className="custom" />);
    expect(container.firstChild).toHaveClass("custom");
  });
});
```

Pour un sous-dossier (ex. `src/components/game-detail/Tabs.tsx`) → test à `src/tests/components/game-detail/Tabs.test.tsx`.

Avant d'écrire, ouvrir un test voisin (`ls apps/web/src/tests/components/ | head`) pour copier le style (imports, helpers, fixtures MSW si réseau).

## 4. Réutiliser ce qui existe

Avant de coder, vérifier si un composant proche existe déjà :

```bash
ls apps/web/src/components/
ls apps/web/src/components/<sous-dossier>/ 2>/dev/null
```

Composants génériques fréquents à connaître : `Chip`, `Carousel`, `GameImage`, `Skeleton`, `LoadingSpinner`, `EmptyState`, `Breadcrumbs`, `GradientButton`, `Header`, `Footer`, `SearchBar`, `BackToTop`. Étendre / paramétrer plutôt que dupliquer.

## 5. Hooks et helpers à connaître

Avant de réinventer, ouvrir `apps/web/src/lib/` :

| Helper | Usage |
|---|---|
| `cn` | merger des classes Tailwind (clsx + tailwind-merge) — **systématique** |
| `export meta` + `pageMeta` (`src/lib/routeMeta.ts`) | titre + meta OG d'une route (pas de hook : meta SSR) |
| `useInfiniteScroll`, `useScrollSpyTab` | comportements scroll récurrents |
| `useRecentSearches`, `useRecentlyViewed` | persistance localStorage |
| `useBrowseFilters`, `useTaxonomyIndexFilter` | filtres mémorisés (browse / hubs taxonomies) |
| `toast` | notifications via sonner |
| `imageVariants`, `dimensions`, `icons` | tokens dérivés / consts partagés |
| `highlightMatch` | mise en évidence de match de recherche |
| `@gamestackr/utils` | formatters partagés web/mobile : `duration`, `greeting`, `pluralize`, `gameLabels` |

Si tu en réutilises un, importer plutôt que recopier la logique.

## 6. Validation

```bash
make web-typecheck                                            # tsc -b --noEmit
pnpm --filter web test src/tests/components/<Nom>.test.tsx   # test ciblé
make web-start                                                # vérifier visuellement la route où le composant est utilisé
```

Si le composant est intégré à une page existante, smoke test visuel obligatoire — un typecheck vert ne garantit pas que l'UI rend correctement.

## 7. Cas particuliers

- **Composant avec animation** : `framer-motion` est dispo. Utiliser les easings du design system (`cf. DESIGN_TOKENS.md` section 7).
- **Composant qui affiche une image de jeu / cover** : passer par `<GameImage>` ou `<BlurhashBackground>`, **pas** `<img>` brut (blurhash, lazy, AVIF gérés).
- **Composant qui contient un lien externe** : valider l'URL ou utiliser un helper sûr. Cf. règles XSS dans `security-auditor`.
- **Composant client-only** (utilise `window`, `localStorage`, `document`) : ⚠️ `apps/web` est **SSR** (`ssr: true`, rendu serveur via `server.mjs`/Passenger). Tout accès au DOM/BOM doit être dans un `useEffect` ou derrière `typeof window !== "undefined"` — un accès au moment du rendu casse le rendu serveur (500 Passenger). Vérifier via `make web-build` ou un test rendant côté serveur.

## Anti-patterns à signaler

- `export default` quand le repo utilise `export function` (incohérent).
- Tests qui assertent l'arbre DOM brut (snapshot fragile) — préférer queries sémantiques.
- `getByTestId` partout — utiliser `getByRole`, `getByLabelText`, `getByText` en priorité.
- Composant qui fait un `fetch` direct — passer par `@gamestackr/api-client`.
- Composant qui hard-code une couleur ou une taille — passer par token.
- Composant nommé en français (`Carrousel` au lieu de `Carousel`) — naming en anglais comme le reste du codebase web.

## Enchaînement typique

1. `new-component-web` (cette skill) — composant + test miroir.
2. Agent `designer` si refinement design nécessaire.
3. Skill `add-design-token` si un token manque pour le composant.
4. Skill `new-route-web` si on en profite pour câbler dans une nouvelle page.
