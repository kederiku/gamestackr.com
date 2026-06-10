---
name: zustand-store
description: Crée, étend ou teste un store Zustand côté web (apps/web/src/<feature>/store.ts) ou mobile (apps/mobile/src/). Selectors ciblés (éviter re-renders), middleware persist/devtools, conventions de JSDoc (WHY/STRUCTURE/DEPS/CAPS), tests avec renderHook + act. À utiliser quand l'utilisateur dit "crée un store Zustand", "ajoute un store pour X", "gère l'état UI de Y", "store qui persiste …", "split ce store".
---

# Zustand — patterns du repo

`apps/web` utilise Zustand pour le **state UI client** persistant (ce qui doit survivre aux re-renders ou aux changements de route). React Query reste la source de vérité du state serveur. Pas de duplication entre les deux.

## Référence du repo : `apps/web/src/home/store.ts`

Ce store sert de modèle. Convention à respecter :

- **Localisation** : `src/<feature>/store.ts` (ex. `home/store.ts`) — colocaliser le store avec la feature, pas un dossier `stores/` central.
- **JSDoc en tête** structuré : `WHY` / `STRUCTURE` / `CAPS` (limites) / `DEPS`. Très utile pour comprendre l'intention plus tard.
- **Constantes nommées en haut du fichier** (`INITIAL_VISIBLE`, `MAX_TAG_ROWS`, etc.), pas de magic numbers dans la logique.
- **Types exportés** (`HomeRow`) si réutilisés ailleurs.

## Squelette type

```ts
/**
 * Store Zustand de <feature> — <résumé en 1 ligne>.
 *
 * WHY : <pourquoi un store global plutôt que state local ? typiquement :
 *   persistance cross-render / cross-route, ou partage entre composants frères>.
 * STRUCTURE :
 *   - `<champ>: <type>` — <usage>.
 *   - `<action>()` — <effet>.
 * CAPS : <limites volumétriques ou métier importantes>.
 * DEPS : <helpers, libs, types externes utilisés>.
 */

import { create } from "zustand";

interface MyState {
  count: number;
  items: string[];
}

interface MyActions {
  increment: () => void;
  setItems: (items: string[]) => void;
  reset: () => void;
}

const INITIAL_STATE: MyState = {
  count: 0,
  items: [],
};

export const useMyStore = create<MyState & MyActions>()((set) => ({
  ...INITIAL_STATE,

  increment: () => set((s) => ({ count: s.count + 1 })),
  setItems: (items) => set({ items }),
  reset: () => set(INITIAL_STATE),
}));
```

## Selectors ciblés — règle d'or perf

**Ne JAMAIS** appeler `useMyStore()` sans selector. Ça force un re-render à **chaque changement** d'un champ quelconque.

```tsx
// ❌ Mauvais : re-render à chaque changement du store
const state = useMyStore();
return <span>{state.count}</span>;

// ✅ Bon : ne re-render que si `count` change
const count = useMyStore((s) => s.count);
return <span>{count}</span>;
```

Pour sélectionner plusieurs champs sans re-rendre dès qu'un seul bouge :

```tsx
import { useShallow } from "zustand/shallow";

const { count, items } = useMyStore(useShallow((s) => ({
  count: s.count,
  items: s.items,
})));
```

Les actions sont **stables** (référence fixe) — extraire sans `useShallow` est OK :

```tsx
const increment = useMyStore((s) => s.increment);
```

## Middleware utiles

### `persist` — localStorage

Référence canonique du repo : `apps/web/src/prefs/store.ts` (avec en bonus la migration des clés legacy).

```ts
import { createJSONStorage, persist } from "zustand/middleware";
import { STORAGE_KEYS } from "@/lib/storageKeys";

export const useFiltersStore = create<State>()(
  persist(
    (set) => ({ /* ... */ }),
    {
      name: STORAGE_KEYS.filters,                       // clé du registre central — jamais de string inline
      version: 1,                                       // bumper si breaking schema
      storage: createJSONStorage(() => safeLocalStorage),   // SSR + Safari navigation privée
      partialize: (state) => ({ filters: state.filters }),  // ne persiste QUE ce qu'on veut
      // migrate: (persistedState, version) => { ... }  // si bump version
    },
  ),
);
```

**Important** :
- **Clé** : toujours depuis le registre central `apps/web/src/lib/storageKeys.ts` (`STORAGE_KEYS`, préfixe `gamestackr.`) — jamais de string inline (risque de typo silencieuse entre lecteurs/écrivains).
- **`safeLocalStorage`** : `StateStorage` défini localement dans `prefs/store.ts` (pas exporté) — le recopier dans le nouveau store. Il no-op quand `localStorage` est indisponible (rendu SSR, Safari navigation privée).
- `partialize` pour exclure les valeurs dérivées / volatiles (sinon hydratation = données obsolètes au reload).
- `version` + `migrate` quand le schéma évolue (sinon les users existants ont du state corrompu en cache).

### `devtools` — Redux DevTools

```ts
import { devtools } from "zustand/middleware";

export const useMyStore = create<State>()(
  devtools(
    (set) => ({ /* ... */ }),
    { name: "MyStore" },        // visible dans Redux DevTools
  ),
);
```

À activer **uniquement en dev** :

```ts
const myStoreImpl = (set, get) => ({ /* ... */ });
export const useMyStore = create<State>()(
  import.meta.env.DEV ? devtools(myStoreImpl, { name: "MyStore" }) : myStoreImpl,
);
```

### Combinaison

Ordre conseillé : `devtools(persist(...))`. `persist` doit être à l'intérieur pour que devtools voie l'hydratation.

## State serveur vs state client — règle

| Type de donnée | Où la stocker |
|---|---|
| Liste de jeux fetchée depuis l'API | React Query (`useGames` via `@gamestackr/api-client`) |
| Filtres choisis par l'utilisateur (chips actifs, tri) | Zustand ou search params URL |
| Préférences UI (thème, taille de grille) | Zustand + `persist` |
| Position de scroll, modal ouvert, drawer | Zustand (transitoire) ou state local |
| Token / user authentifié | React Query (`useMe`) — l'auth est state serveur |

**Ne JAMAIS** dupliquer dans Zustand une donnée que React Query gère déjà — sinon il faut synchro les deux à chaque mutation, source de bugs.

## Actions avec async

Zustand ne contraint pas la signature des actions. Pour les actions async, gérer le loading + l'erreur dans le store si pertinent :

```ts
interface State {
  status: "idle" | "loading" | "error";
  error: string | null;
  data: Data | null;
}

interface Actions {
  load: () => Promise<void>;
}

export const useDataStore = create<State & Actions>()((set, get) => ({
  status: "idle",
  error: null,
  data: null,

  load: async () => {
    set({ status: "loading", error: null });
    try {
      const data = await fetchSomething();
      set({ data, status: "idle" });
    } catch (e) {
      set({ status: "error", error: (e as Error).message });
    }
  },
}));
```

**Mais** : avant d'écrire ça, vérifier si React Query ne fait pas le job. Si c'est un fetch d'API, c'est presque toujours `useQuery` la bonne réponse, pas Zustand.

## Tests

Localisation : `src/tests/stores/<nom>.test.ts` — trois exemples existants : `home.test.ts`, `prefs.test.ts`, `consent.test.ts`.

Stores de référence : `home/store.ts` (volatile), `prefs/store.ts` (persisté — référence canonique), `consent/store.ts` (minimal).

```ts
import { describe, it, expect, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";

import { useMyStore } from "@/<feature>/store";

describe("useMyStore", () => {
  beforeEach(() => {
    useMyStore.getState().reset();
  });

  it("increments count", () => {
    const { result } = renderHook(() => useMyStore());
    act(() => result.current.increment());
    expect(result.current.count).toBe(1);
  });

  it("setItems replaces the list", () => {
    act(() => useMyStore.getState().setItems(["a", "b"]));
    expect(useMyStore.getState().items).toEqual(["a", "b"]);
  });
});
```

Points clés :
- **`reset()` au beforeEach** — sinon les tests partagent l'état (Zustand est un singleton).
- **`act(...)`** autour des set du store quand on observe via `renderHook`.
- **Accès direct via `getState()`** pour les assertions hors render.

Pour un store **persisté** : tester aussi qu'au reload, l'hydratation rend bien le state attendu (mocker `localStorage` ou utiliser `jsdom` qui en a un).

## Quand split un store en plusieurs

Indices :
- Plus de 5-7 actions dans un même store.
- Deux groupes de champs jamais lus ensemble (par 2 features distinctes).
- Une partie du store est persisté, l'autre est volatile.
- Le store touche 3+ features.

Split = créer 2 fichiers `src/<f1>/store.ts` + `src/<f2>/store.ts`. Pas de "rootStore" global.

## Anti-patterns

- **`useMyStore()` sans selector** → re-renders inutiles partout. Bloquant en review.
- **`persist` sans `partialize`** → state dérivé persisté → bugs d'hydratation au reload.
- **Action qui retourne une Promise mais le composant l'attend pas (`fire-and-forget`)** → loading state pas propre.
- **Store qui fetch directement l'API** → c'est le job de React Query. Sauf cas rares (état dérivé d'un fetch complexe qu'on persiste).
- **Mutation directe d'un objet imbriqué** : `state.items.push(x)` puis `set({ items: state.items })` → Zustand voit la même référence, pas de re-render. Toujours créer un nouveau tableau/objet : `set((s) => ({ items: [...s.items, x] }))`.
- **`subscribe()` dans un composant** : utiliser le hook `useMyStore` à la place. `subscribe` est pour les effets hors composant (rares).
- **Plusieurs versions de `create()` empilées** — confusion. Garder une seule chaîne de middleware.

## Mobile

Côté `apps/mobile`, Zustand fonctionne pareil. Pour `persist` :
- **Pas de `localStorage` en RN** — utiliser `@react-native-async-storage/async-storage` :

```ts
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

persist(
  (set) => ({ /* ... */ }),
  {
    name: "mobile-store",
    storage: createJSONStorage(() => AsyncStorage),
  },
)
```

Pour le **token JWT** : utiliser `expo-secure-store` (keychain iOS / EncryptedSharedPrefs Android), **pas** AsyncStorage. Le repo a déjà le pattern (AuthAdapter mobile dans `@gamestackr/api-client`).

## Enchaînement typique

1. `zustand-store` (cette skill) — créer le store + selectors + tests.
2. `new-component-web` — composant qui consomme le store.
3. `test-writer` — couvrir le composant en intégration avec le store.
