# Design Tokens — apps/web

> Référence rapide des tokens, utilities et constantes partagées.
> Source de vérité : [`src/styles/globals.css`](src/styles/globals.css).
> Tailwind v4 expose automatiquement chaque variable `--*` du `@theme` block comme utility class (ex : `--color-bg-card` → `bg-bg-card`, `--radius-card` → `rounded-card`).

## Sommaire

1. [Couleurs](#1-couleurs)
2. [Typographie](#2-typographie)
3. [Échelle d'icônes](#3-échelle-dicônes)
4. [Espacements & layout](#4-espacements--layout)
5. [Shadows](#5-shadows)
6. [Radius](#6-radius)
7. [Easings & animations](#7-easings--animations)
8. [Utilities composées](#8-utilities-composées)
9. [Accessibilité](#9-accessibilité)
10. [Règles de migration](#10-règles-de-migration)

---

## 1. Couleurs

Le site est **100% dark mode** (`<html data-theme="dark">` fixé dans `index.html`).

### Surfaces (backgrounds)

| Token | Valeur | Usage |
|---|---|---|
| `bg-bg` | `#0a0a0a` | Fond global de l'app |
| `bg-bg-elevated` | `#141416` | Surface élevée (header burger, dropdown, lightbox) |
| `bg-bg-card` | `#1a1a1d` | Cards de contenu |
| `bg-bg-chip` | `#232326` | Chips au repos |
| `bg-bg-chip-active` | `#313135` | Chips au hover |
| `bg-bg-divider` | `#26262a` | Bordures de séparation |
| `bg-bg-glass` | `rgba(14,14,16,0.72)` | Header sticky (à utiliser avec `backdrop-blur`) |

### Overlays (sur images / lightbox)

| Token | Valeur | Usage |
|---|---|---|
| `bg-overlay` | `rgba(0,0,0,0.5)` | Overlay standard (back button hero) |
| `bg-overlay-strong` | `rgba(0,0,0,0.85)` | Overlay fort (modal / lightbox) |
| `bg-overlay-vignette` | `rgba(10,10,10,0.6)` | Vignette dégradée sur hero |

### Accents (brand)

| Token | Valeur | Usage |
|---|---|---|
| `accent` | `#7c3aed` | Brand primary |
| `accent-hover` | `#8b4ff5` | Hover state |
| `accent-from` | `#3b82f6` | Gradient start (blue) |
| `accent-to` | `#a855f7` | Gradient end (purple) |
| `accent-muted` | `rgba(124,58,237,0.16)` | Background subtle accent |
| `accent-ring` | `rgba(124,58,237,0.4)` | Outline focus, halo card hover |

> Le gradient signature `from-accent-from to-accent-to` est réservé aux éléments brand-forts : logo, CTA primaire, lettres A-Z des index, badges initiales franchises.

### Status

| Token | Valeur | Ratio sur `bg` | Usage |
|---|---|---|---|
| `success` | `#10b981` | ~7:1 | Succès, "vu", ShieldCheck 2FA actif |
| `success-bg` | `rgba(16,185,129,0.14)` | — | Background success |
| `danger` | `#ef4444` | ~5:1 | Erreurs (bordures, surfaces, actions destructives) |
| `warning` | `#f59e0b` | ~9:1 (AAA) | Avertissements non-critiques sur **surfaces et indicateurs** — jauge de force "moyen" du `PasswordStrengthMeter` **mobile**, badges "en attente". Côté web, le texte inline d'avertissement passe par `status-warning` (ci-dessous) — même répartition que `danger` (surfaces) vs `status-error` (texte). **Jamais** confondu avec `danger` ni avec le violet brand (`accent-to`). Parité web (`--color-warning` dans `globals.css`) + mobile (`colors.warning` dans `theme.ts`). |

### Status inline (texte uniquement)

Tokens doux pour du texte de statut sur fond dark. **Ne jamais utiliser pour des surfaces, bordures ou backgrounds** — uniquement pour le texte inline (messages d'erreur de formulaire, indicateurs d'état). Contraste ≥ 4.5:1 (AA) sur `bg-bg-card`.

| Token | Valeur | Ratio sur bg-bg-card | Usage |
|---|---|---|---|
| `status-error` | `#f87171` | ~5.8:1 | Erreurs inline de formulaire (`role="alert"`) |
| `status-success` | `#4ade80` | ~8.6:1 | Confirmations inline, icône "copié" |
| `status-warning` | `#fde68a` | ~11.2:1 | Avertissements inline (codes de secours, 2FA) |

> **Règle** : `text-status-error` remplace `text-red-400`, `text-status-success` remplace `text-green-400`, `text-status-warning` remplace `text-amber-300` dans toute la surface auth. `danger` (#ef4444) reste pour les bordures destructives et backgrounds d'alerte.

### Studio mark (placeholder logo)

Gradient chaud orange→rouge du placeholder de logo studio (`StudioHero` sans `logo_url`). Consommé via `from-studio-mark-from via-studio-mark-via to-studio-mark-to`.

| Token | Valeur | Usage |
|---|---|---|
| `studio-mark-from` | `#f59e0b` | Début du gradient (ambre) |
| `studio-mark-via` | `#f97316` | Milieu (orange) |
| `studio-mark-to` | `#ef4444` | Fin (rouge) |

### Texte (échelle de contraste)

| Token | Valeur | Ratio sur `bg` | Usage | WCAG |
|---|---|---|---|---|
| `text-text` | `#f5f5f7` | ~17:1 | Corps principal, titres | AAA |
| `text-text-muted` | `#a3a3a8` | ~8:1 | Body secondaire, légendes | AAA |
| `text-text-dim` | `#707074` | ~5:1 | Eyebrow, counts, sublabels | AA |
| `text-text-faint` | `#4d4d52` | ~3.2:1 | **DÉCO UNIQUEMENT** — séparateurs `·`, chevrons icônes | ❌ AA |

> ⚠️ **`text-faint` est sous le seuil AA.** Réservé strictement aux éléments décoratifs (`aria-hidden="true"`). Ne jamais utiliser pour du texte significatif. Audit effectué — tous les usages actuels sont aria-hidden (séparateurs `·`, chevrons décoratifs).

---

## 2. Typographie

### Polices

| Token | Famille CSS | Usage |
|---|---|---|
| `font-sans` | `"Geist Variable"` (self-hosted via `@fontsource-variable/geist`) | Body, UI |
| `font-display` | `"Geist Variable"` (alias sémantique) | Gros titres |
| `font-mono` | `"Geist Mono Variable"` (self-hosted via `@fontsource-variable/geist-mono`) | Métadonnées, counts tabular, eyebrow |

OpenType features actives : `ss01`, `ss03`, `cv11` (variantes Geist design system).

### Utilities composées (`@layer components`)

| Classe | Définition | Usage |
|---|---|---|
| `.eyebrow` | mono 11px medium uppercase tracking 0.08em color text-dim | Label au-dessus d'une section |
| `.h-display` | display semibold tracking -0.03em leading 1 | Base pour gros titres |
| `.h-display-xl` | display semibold `clamp(2rem, 5vw, 3.5rem)` tracking -0.03em leading 1 | Titres pages d'index (Studios, Franchises, Catalogue, TaxonomyHub) |
| `.h-display-lg` | display semibold `clamp(1.75rem, 2.5vw, 2.25rem)` tracking -0.02em leading 1 | Stat numbers ("128 jeux") |
| `.text-meta` | mono 12px color text-muted tracking 0.02em | Métadonnées courtes |
| `.text-shadow-hero` | text-shadow double couche | Titres sur image (hero) |
| `.text-shadow-card` | text-shadow simple | Titres sur card image |

### Échelle ad-hoc (à éviter dans le nouveau code)

Tailwind reste utilisable pour les cas particuliers : `text-[Npx]`, `text-[clamp(...)]`. Préférer les utilities ci-dessus quand un cas standard existe — ne pas inventer une nouvelle taille si une existante suffit.

---

## 3. Échelle d'icônes

Source : [`src/lib/icons.ts`](src/lib/icons.ts).

| Constante | Pixels | Usage |
|---|---|---|
| `ICON_SIZE.xs` | 12 | Chevrons en chip, badges inline |
| `ICON_SIZE.sm` | 14 | Breadcrumbs, trailing chip, indicateurs secondaires |
| `ICON_SIZE.md` | 16 | Boutons header, dropdown menu items, inputs leading |
| `ICON_SIZE.lg` | 18 | Logo gamepad header/footer, searchbar leading |
| `ICON_SIZE.xl` | 20 | Burger menu, back-to-top, gros boutons icône |
| `ICON_SIZE["2xl"]` | 22 | Flèches carousel, play overlay card |
| `ICON_SIZE["3xl"]` | 28 | Flèches lightbox, gros chevrons immersifs |
| `ICON_SIZE.hero` | 36 | Empty state, logo login, illustrations |

**Usage :**

```tsx
import { ICON_SIZE } from "@/lib/icons";

<ChevronRight size={ICON_SIZE.sm} />
```

Migration progressive — du nouveau code utilise ces constantes ; le legacy migre quand on touche un fichier.

---

## 4. Espacements & layout

L'app utilise l'échelle native Tailwind (`p-1 = 4px`, `p-2 = 8px`, …). Base 8px.

### Constantes partagées

Source : [`src/lib/dimensions.ts`](src/lib/dimensions.ts).

| Constante | Valeur | Usage |
|---|---|---|
| `HERO_HEIGHT` | `280` | Hauteur du hero parallax (fiche jeu) |
| `BACK_TO_TOP_THRESHOLD` | `800` | Seuil de scroll (px) d'apparition du FAB BackToTop |

### Container max-width

| Valeur | Usage |
|---|---|
| `max-w-[1680px]` | Wrapper principal des pages (centré, `mx-auto`) |

### Scroll-padding-top

`scroll-padding-top: 120px` ([`globals.css:132`](src/styles/globals.css#L132)) — réserve la hauteur du header sticky + nav scroll-spy de la fiche jeu pour que les ancres `#section-*` ne soient pas masquées.

---

## 5. Shadows

| Token | Usage |
|---|---|
| `shadow-card` | Cards de contenu |
| `shadow-popover` | Menus dropdown, popovers |
| `shadow-hero` | Image hero immersive |
| `shadow-glow` | Halo accent autour des cards en hover (signature premium) |

---

## 6. Radius

Sémantiques (Tailwind v4 expose les utilities `rounded-{name}`).

| Token | Valeur | Usage |
|---|---|---|
| `radius-button` | 8px | Boutons, badges |
| `radius-card` | 12px | Cards, surfaces élevées |
| `radius-modal` | 16px | Modals, sheets, accordions |
| `radius-pill` | 9999px | Chips, avatars, indicateurs ronds |

---

## 7. Easings & animations

| Token | Courbe | Usage |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Transitions UI standard |
| `--ease-spring` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Apparitions "rebondies" (play overlay, scale-in) |

### Keyframes CSS

- `shimmer` — Skeleton (1.5s loop)
- `hero-progress` — Barre de progression dot actif HomeHero
- `pulse-dot` — Indicateur "vivant" eyebrow hero
- `page-fade-in` — Fade léger 150ms sur chaque navigation

`prefers-reduced-motion: reduce` neutralise les animations CSS ambiantes ([`globals.css:202-207`](src/styles/globals.css#L202-L207)).

---

## 8. Utilities composées

### `.auth-glass-card`

Carte semi-transparente pour les pages auth full-screen (login, register, verifier-email, mot-de-passe-oublie). Combine `bg-bg-elevated/70` + `backdrop-blur-xl` + `border-white/10` + `rounded-modal` + `shadow-popover`.

```html
<div class="auth-glass-card relative z-10 w-full max-w-sm">
  <!-- formulaire auth -->
</div>
```

Utilisé avec `AuthBackdrop` (halos CSS) pour le contexte fond dégradé. L'opacité `/70` maintient le contraste texte/fond ≥ 4.5:1 (WCAG AA) même avec le backdrop animé.

---

### `.card-interactive`

Pattern card cliquable du site (border subtle + bg-card/70 + hover border + focus ring).

```html
<Link className="card-interactive group/row flex items-center gap-3 px-3.5 py-3 hover:-translate-y-px">
  ...
</Link>
```

Le `hover:-translate-y-*` reste inline car la magnitude varie (px pour les list cards denses, 0.5 pour les top cards visuelles).

Sites d'usage : [`StudiosIndexListCard`](src/components/studio/StudiosIndexListCard.tsx), [`StudiosIndexTopCard`](src/components/studio/StudiosIndexTopCard.tsx), [`FranchisesIndexListCard`](src/components/franchise/FranchisesIndexListCard.tsx), [`FranchisesIndexTopCard`](src/components/franchise/FranchisesIndexTopCard.tsx), [`StudioFamily`](src/components/studio/StudioFamily.tsx).

### `.no-scrollbar`

Masque les scrollbars natives sur les carousels horizontaux ([`Carousel`](src/components/Carousel.tsx), rows de la home). Combine `::-webkit-scrollbar { display: none }` + `scrollbar-width: none` (Firefox).

### `.page-fade-in`

Animation CSS pure 150ms fade-in. Appliquée sur le wrapper de chaque route via `key={pathname}` ([`_layout.tsx:44`](src/routes/_layout.tsx#L44)).

> Volontairement CSS pur (pas Framer Motion) — `will-change`/opacity créerait un stacking context qui isolerait les sticky bars internes (`GameSectionNav`) du `backdrop-filter` global → glassmorphism cassé.

---

## 9. Accessibilité

### Focus-visible global

Défini dans [`globals.css:212-219`](src/styles/globals.css#L212-L219) sur `button`, `a`, `input`, `[tabindex]` :

```css
outline: 2px solid var(--color-accent-to);
outline-offset: 2px;
border-radius: 6px;
```

Tous les éléments natifs interactifs ont donc un ring de focus par défaut au clavier (mais pas à la souris, grâce à `:focus-visible`). Les renforcements explicites dans les composants (~24 occurrences de `focus-visible:ring-*`) sont là pour customiser la couleur/offset dans des contextes spécifiques (input avec border-color custom, checkbox via `peer-focus-visible`, etc.).

### `prefers-reduced-motion`

Respecté côté CSS pur ([`globals.css:202-207`](src/styles/globals.css#L202-L207)). Framer Motion est utilisé avec `useReducedMotion` dans les composants qui en font usage ([`StudioFamily`](src/components/studio/StudioFamily.tsx)).

### Helpers a11y

- [`notify`](src/lib/toast.ts) — toasts Sonner avec durées normalisées, extraction d'erreur depuis `ApiError`/`Error`/`string`
- [`RouteError`](src/components/RouteError.tsx) — fallback global attaché à `errorElement` du router ; préserve Header/Footer en cas de crash dans une route enfant

---

## 10. Règles de migration

Pour nouveau code ou refactor :

1. **Couleurs** — toujours via tokens (`text-text-muted`, `bg-bg-card`, etc.). Pas de `#RRGGBB` inline. Les gradients sémantiques (creators avatar) sont dans [`src/lib/colors.ts`](src/lib/colors.ts) (`CREATOR_GRADIENTS`).
2. **Tailles d'icônes** — `ICON_SIZE.*` depuis [`src/lib/icons.ts`](src/lib/icons.ts). Pas de `size={15}` ou `size={22}` ad-hoc.
3. **Titres display** — `.h-display-xl` / `.h-display-lg` pour les patterns courants ; `text-[clamp(...)]` autorisé uniquement pour les heros spécifiques (HomeHero, GameHero, StudioHero, FranchiseHubPage).
4. **Cards cliquables** — `.card-interactive` + le translate inline. Pas de copie/colle des 70 caractères de classes.
5. **Toasts** — `notify.success/error/info` depuis [`src/lib/toast.ts`](src/lib/toast.ts), pas `toast(...)` direct.
6. **Erreurs de route** — attaché automatiquement via `errorElement` du router ; ne pas ajouter un ErrorBoundary manuel par route.

### À ne PAS faire

- ❌ Hex inline : `text-[#a855f7]` → utiliser `text-accent-to`
- ❌ Réinvention boutons : si tu écris `bg-gradient-to-br from-accent-from to-accent-to ... h-12 w-full rounded-xl`, c'est `<GradientButton>`
- ❌ Tailles texte arbitraires sans raison : `text-[15px]` si `text-sm` (14px) ou `text-base` (16px) ferait l'affaire
- ❌ `useState`-piloté global state qui pourrait passer par TanStack Query
- ❌ Mock du store auth (`useAuthStore` supprimé — l'auth passe par `useMe()` de `@/api/queries`)
