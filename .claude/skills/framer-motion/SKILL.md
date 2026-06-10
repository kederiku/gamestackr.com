---
name: framer-motion
description: Patterns d'animation framer-motion côté web (déjà utilisé dans HomeRow, PlaylistAccordion, CoverLightbox, GlobalSearchPanel, MobileMetaAccordion) — motion, AnimatePresence, variants, useReducedMotion (a11y obligatoire), layout animations, easings du design system. À utiliser quand l'utilisateur dit "anime ce composant", "transition d'entrée/sortie", "animation framer", "modal fade", "expand/collapse", "stagger", "layout animation", "reduced motion".
---

# framer-motion — patterns du repo

`apps/web` utilise `framer-motion ^12.0.0`. Conventions strictes : **toute animation doit respecter `prefers-reduced-motion`** (a11y), **utiliser les easings du design system**, et rester légère (GPU-friendly).

## Composants du repo qui utilisent framer-motion (à lire en référence)

| Composant | Pattern montré |
|---|---|
| `apps/web/src/components/HomeRow.tsx` | `motion` + `useReducedMotion` (slide-in lazy) |
| `apps/web/src/components/PlaylistAccordion.tsx` | `motion` + `AnimatePresence` + `useReducedMotion` (expand/collapse) |
| `apps/web/src/components/CoverLightbox.tsx` | `motion` + `AnimatePresence` (modal fade + scale) |
| `apps/web/src/components/GlobalSearchPanel.tsx` | `AnimatePresence` + `motion` + `useReducedMotion` (overlay search) |
| `apps/web/src/components/game-detail/MobileMetaAccordion.tsx` | expand/collapse mobile |

**Toujours ouvrir un de ces fichiers** pour caler le style avant d'animer quelque chose de nouveau.

**Contre-exemple à connaître** : `BackToTop.tsx` a été volontairement refactoré **sans** framer-motion (CSS transitions) — le composant est monté sur toutes les pages, le coût bundle de framer-motion n'y est pas justifié. Pour un composant global/léger, préférer ce pattern.

## Règle d'or : `useReducedMotion` obligatoire

```tsx
import { motion, useReducedMotion } from "framer-motion";

export function MyAnimated() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.3, ease: "easeOut" }}
    >
      ...
    </motion.div>
  );
}
```

- `initial={false}` : pas d'animation initiale (rend directement à l'état `animate`).
- `duration: 0` : transition instantanée (pour les changements d'état où on veut quand même que React commit le state).
- **Pas d'exception** : même les "petites" animations doivent respecter ça. Le setup test du repo mocke `useReducedMotion` (`apps/web/src/tests/setup.ts`).

## Patterns de base

### 1. Apparition simple (mount)

```tsx
<motion.div
  initial={{ opacity: 0 }}
  animate={{ opacity: 1 }}
  transition={{ duration: 0.2 }}
>
```

### 2. Apparition + sortie — `AnimatePresence`

```tsx
import { AnimatePresence, motion } from "framer-motion";

<AnimatePresence>
  {isOpen && (
    <motion.div
      key="modal"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.2 }}
    >
      ...
    </motion.div>
  )}
</AnimatePresence>
```

Points clés :
- **`key` stable** sur l'enfant — sans ça, `AnimatePresence` ne sait pas quoi animer en sortie.
- **`exit` uniquement avec `AnimatePresence`** comme parent — sinon ignoré.
- **Une seule animation à la fois** par défaut. Pour un mode "wait" (attendre la sortie avant l'entrée) : `<AnimatePresence mode="wait">`.

### 3. Variants — animations nommées

Utile quand plusieurs états ou plusieurs enfants se coordonnent.

```tsx
const variants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

<motion.ul
  initial="hidden"
  animate="visible"
  variants={{
    visible: { transition: { staggerChildren: 0.05 } },
  }}
>
  {items.map((item) => (
    <motion.li key={item.id} variants={variants}>
      {item.name}
    </motion.li>
  ))}
</motion.ul>
```

**Stagger** : `staggerChildren` sur le parent → délais entre enfants. À doser : 50-80ms = naturel ; 200ms+ = pénible.

### 4. Layout animations — déplacement automatique

```tsx
<motion.div layout transition={{ duration: 0.25, ease: "easeInOut" }}>
  ...
</motion.div>
```

`layout` anime automatiquement les changements de position/taille (ajout/suppression dans une liste, resize). Performant tant que le contenu est simple.

Pour faire "voler" un élément d'une position à une autre entre 2 composants : `layoutId="<id-unique>"`.

```tsx
{!expanded && <motion.div layoutId="thumb-42" />}
{expanded && <motion.div layoutId="thumb-42" /* + classes plus grandes */ />}
```

### 5. Gestures — hover, tap, drag

```tsx
<motion.button
  whileHover={{ scale: 1.05 }}
  whileTap={{ scale: 0.95 }}
  transition={{ duration: 0.1 }}
>
```

Pour le drag : `<motion.div drag dragConstraints={...} />`. Rare dans le repo, mais possible.

### 6. Animations contrôlées par scroll

```tsx
import { motion, useScroll, useTransform } from "framer-motion";

const { scrollY } = useScroll();
const opacity = useTransform(scrollY, [0, 200], [0, 1]);

<motion.div style={{ opacity }}>...</motion.div>
```

Utile pour des effets parallaxes ou des barres sticky qui fade-in au scroll.

## Easings du design system

Au lieu de `ease: "easeOut"` arbitraire, utiliser les 2 courbes du design system (documentées dans `apps/web/DESIGN_TOKENS.md` section 7). Leurs équivalents JS pour `transition.ease` (framer-motion ne lit pas les variables CSS) :

```ts
const EASE_OUT = [0.22, 1, 0.36, 1];      // --ease-out : majorité des transitions UI
const EASE_SPRING = [0.34, 1.56, 0.64, 1]; // --ease-spring : micro-interactions ludiques

<motion.div transition={{ duration: 0.25, ease: EASE_OUT }} />
```

Si un easing manque pour ton cas → skill `add-design-token` pour le rajouter (catégorie `--ease-*`). **Anti-pattern** : inventer une courbe hors des 2 courbes du DS.

## Performance — éviter les pièges

- **Animer `transform` et `opacity`** → GPU-accelerated, smooth.
- **Animer `width`/`height`/`top`/`left`** → reflow, jankey. Préférer `scale` + `translate`.
- **`will-change: transform`** : framer ajoute déjà des hints. Ne pas surcharger en CSS sauf cas précis.
- **Ne pas animer 100 éléments en simultané** : le `staggerChildren` aide à étaler la charge.
- **`layout` sur une grande liste** : coûteux. Pour les listes longues, animer item par item avec `AnimatePresence` ciblé.
- **`useScroll` qui setState dans un render fréquent** : peut tuer les perfs. Préférer `useTransform` qui reste imperative sans déclencher de re-render.

## A11y au-delà de `useReducedMotion`

- Modal animé → toujours **`role="dialog"` + `aria-modal="true"` + focus trap** + ESC pour fermer.
- Élément qui apparaît avec un grand changement de layout → annoncer côté lecteur d'écran (`aria-live` si applicable).
- **Pas d'animation infinie clignotante** (épilepsie). Si une animation tourne en boucle, vérifier qu'elle est subtile.
- **Pas de flash brutal** (gros opacity 0 → 1 sur du blanc sur dark mode). Préférer easing `easeOut` + durée 200-300ms.

## Tests

Le setup de test (`apps/web/src/tests/setup.ts`) stubbe `matchMedia` avec `matches: false` → `useReducedMotion()` retourne `false`, donc la motion est **activée** dans les tests. Mais jsdom n'exécute pas les animations : on teste **l'état final**, pas la transition.

```tsx
// src/tests/components/MyAnimated.test.tsx
it("renders the visible content", () => {
  render(<MyAnimated open />);
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});
```

Pas besoin de `waitFor` les animations.

## Anti-patterns

- **Animer sans `useReducedMotion`** : bloquant en review.
- **Hex / valeur hardcodée dans `transition`** au lieu d'un token DS easing.
- **`AnimatePresence` sans `key`** sur l'enfant → exit ne s'anime jamais.
- **`motion.div` autour de TOUT** "au cas où". Animer seulement ce qui le mérite UX.
- **`<motion.button>` qui re-render à chaque parent render** sans `useMemo` des variants → coût inutile. Sortir les variants en const en haut de fichier.
- **Importer `framer-motion/dom`** sans raison : tree-shake meilleur via `from "framer-motion"`.
- **Animer le `body` ou un layout shell** → CLS (cumulative layout shift) côté Web Vitals.
- **Combiner `layout` + animation manuelle de `width`** → conflit, comportement imprévisible. Choisir l'un ou l'autre.

## Enchaînement typique

1. Agent `designer` cadre l'animation visuellement.
2. `framer-motion` (cette skill) — implémentation + `useReducedMotion`.
3. `add-design-token` si easing manque.
4. `test-writer` — état final testé, pas la transition.
5. `accessibility-auditor` — vérifier modal/focus trap/aria si l'animation introduit un dialog ou un overlay.
