# Audit Senior — Design / UI-UX / React — `apps/web/`

> **Date :** 2026-05-20 · **Branche :** `feat/game-rich-metadata` · **Périmètre :** front uniquement (`apps/web/`), pas de revue de `apps/api/`.
> **Méthode :** lecture intégrale `globals.css`, configs, routes, primitifs (Chip/GradientButton/EmptyState/Skeleton), `grep` ciblés (`text-[`, `size={`, `focus-visible`, `aria-`, `role=`, gradients, ErrorBoundary), inventaire des 84 composants.

---

## Sommaire

1. [Synthèse exécutive](#1-synthèse-exécutive)
2. [Design & cohérence visuelle](#2-design--cohérence-visuelle)
3. [UX & interactions](#3-ux--interactions)
4. [Accessibilité](#4-accessibilité)
5. [Qualité code React](#5-qualité-code-react)
6. [Manques fondamentaux](#6-manques-fondamentaux)
7. [Backlog priorisé](#7-backlog-priorisé)

---

## 1. Synthèse exécutive

### Verdict global

**Le code est mûr et globalement homogène — ~9/10 sur l'ensemble.** Le design system est bien tenu, l'architecture React est exemplaire (TanStack Query + code-split + types stricts), l'accessibilité a été pensée en profondeur (273 occurrences d'`aria-`, focus-visible global). Les défauts sont **mineurs** et concentrés sur 3 axes : régularité de la typographie inline, absence d'ErrorBoundary, et quelques inconsistances visuelles dans les gros composants home.

### Scores par axe

| Axe | Score | Verdict |
|---|---|---|
| Design & cohérence visuelle | 8.5/10 | Tokens excellents, échelle typo trop ad-hoc |
| UX & interactions | 8/10 | Pattern d'erreurs incomplet, états bien standardisés |
| Accessibilité | 9/10 | Focus global, ARIA riche, contrastes documentés |
| Qualité code React | 9.5/10 | Production-ready, zéro dette technique visible |

### Top 5 chantiers (ratio impact/effort)

1. **Échelle typographique Tailwind** — remplacer ~80 `text-[Npx]` et `text-[clamp(...)]` par 6-8 tailles nommées
2. **ErrorBoundary par route** — aujourd'hui une erreur dans une route crashe tout le shell
3. **Focus-visible explicite sur les wrappers `<div>`/`<label>` cliquables** — le ring global ne couvre que `button/a/input/[tabindex]`
4. **Extraire les 4 gradients creators dupliqués** entre `ContinueWatching` et `FeaturedCreators`
5. **Supprimer `useAuthStore` mort** (code admis comme tel dans le fichier)

### Récap verdicts

| ✅ OK | ⚠️ Mineur | 🔴 Majeur | ❌ Manquant |
|---|---|---|---|
| Tokens design, Iconographie (lib unique), Espacements, Dark mode, Architecture, Fetch data, TS strict, Memoization, Images, Code splitting, Tests, Nommage, Imports, Dette technique, Sémantique HTML, Alt text, Reduced motion, ARIA | Échelle typo, Tailles icônes ad-hoc, Pattern Toast peu standardisé, Hover/focus sur cards à harmoniser, `text-faint` sous AA (assumé), `any` dans factories de tests, `useAuthStore` mort | — | ErrorBoundary, Tests a11y automatisés, Documentation `DESIGN_TOKENS.md` |

---

## 2. Design & cohérence visuelle

### 2.1 Tokens (couleurs, fonts, shadows, radius) — ✅ OK

**Constat.** Système de tokens **excellent**, centralisé dans [`globals.css:9-84`](apps/web/src/styles/globals.css#L9-L84) via Tailwind v4 `@theme` block. Couvre :
- 14 couleurs (`bg-*`, `accent-*`, `text-*`, `success`, `danger`) avec variants (muted/dim/faint/ring/glass/overlay)
- 3 familles de polices (`sans`, `display`, `mono`) — Geist alias display
- 4 shadows nommées (`card`, `popover`, `hero`, `glow`)
- 4 radius sémantiques (`button` 8px, `card` 12px, `modal` 16px, `pill`)
- 2 easings centralisés (`ease-out`, `ease-spring`)

Chaque token a un **commentaire qui explique l'intention** (rare et précieux — voir [`globals.css:32-34`](apps/web/src/styles/globals.css#L32-L34) pour `accent-ring`).

**Verdict.** ✅ OK — design system mature, intention documentée, base solide pour scaler.

**Recommandation.** Aucune action prioritaire. Optionnel : un `DESIGN_TOKENS.md` qui matérialise le contrat token ↔ usage pour les nouveaux contributeurs.

### 2.2 Échelle typographique — ⚠️ Mineur

**Constat.** Hiérarchie claire mais **trop de tailles arbitraires inline**. Mesure : ~80 occurrences de `text-[Npx]` et `text-[clamp(...)]` dans [`apps/web/src/components/`](apps/web/src/components/).

Exemples symptomatiques :
- [`HomeRow.tsx:142`](apps/web/src/components/HomeRow.tsx#L142) : `text-[26px] sm:text-[30px]` / `text-[22px]`
- [`FranchisesIndexPage.tsx:145`](apps/web/src/components/FranchisesIndexPage.tsx#L145) : `text-[clamp(2rem,5vw,3.5rem)]`
- [`FranchisesIndexPage.tsx:217`](apps/web/src/components/FranchisesIndexPage.tsx#L217) : `text-[22px] sm:text-[26px]`
- [`StudiosIndexPage.tsx:141`](apps/web/src/components/StudiosIndexPage.tsx#L141) : `text-[clamp(2rem,5vw,3.5rem)]` (dupliqué)
- [`TaxonomyHubPage.tsx:178`](apps/web/src/components/TaxonomyHubPage.tsx#L178) : `text-[clamp(2rem,5vw,3.5rem)]` (3e duplicate)
- [`ContinueWatching.tsx:93`](apps/web/src/components/home/ContinueWatching.tsx#L93) : `text-[22px]`
- Tailles "eyebrow" mono : `text-[10px]`, `text-[11px]`, `text-[11.5px]` mélangées

3 utilities existent ([`globals.css:236-258`](apps/web/src/styles/globals.css#L236-L258)) : `.eyebrow`, `.h-display`, `.text-meta` — mais elles ne sont **quasiment pas utilisées** : grep montre 1-2 hits seulement. Les composants reproduisent la même mise en forme manuellement.

**Verdict.** ⚠️ Mineur — la cohérence visuelle est sauvée par la copie/colle, pas par un système. Refactor coûteux mais simple.

**Recommandation.**
1. Étendre `tailwind.config` (ou `@theme`) avec une scale typo nommée :
   ```
   text-display-xl (clamp(2rem,5vw,3.5rem))
   text-display-lg (clamp(1.75rem,2.5vw,2.25rem))
   text-display-md (22-26px responsive)
   text-eyebrow (10-11px mono uppercase tracking-wide)
   text-meta (12-13px mono)
   ```
2. Élargir les utilities CSS dans [`globals.css:236-258`](apps/web/src/styles/globals.css#L236-L258) avec variantes : `.eyebrow-sm`, `.eyebrow-md`, `.h-display-xl`, `.h-display-lg`.
3. Migration progressive : commencer par les 3 fichiers les plus dupliqués (FranchisesIndexPage, StudiosIndexPage, TaxonomyHubPage).

### 2.3 Composants primitifs — ✅ OK

**Constat.** Couverture suffisante, qualité élevée.

- [`Chip.tsx`](apps/web/src/components/Chip.tsx) — discrimination de type `to ? Link : button`, 2 tailles, slot `trailing`. Pattern union safe sans assertion (lignes 18-30). **Exemplaire.**
- [`GradientButton.tsx`](apps/web/src/components/GradientButton.tsx) — CTA primaire 48px, spinner intégré, auto-disable. Code minimaliste.
- [`EmptyState.tsx`](apps/web/src/components/EmptyState.tsx) — icône Lucide + titre + description + action slot, `fullHeight` pour les pages 404/empty. Bien dimensionné.
- [`Skeleton.tsx`](apps/web/src/components/Skeleton.tsx) + `SkeletonCard` — shimmer 1.5s CSS pur ([`globals.css:164-167`](apps/web/src/styles/globals.css#L164-L167)).
- [`Avatar.tsx`](apps/web/src/components/Avatar.tsx) + [`CreatorAvatar.tsx`](apps/web/src/components/CreatorAvatar.tsx) — fallback initiales avec couleur déterministe.

**Manque potentiel :** pas de `<Button>` standalone neutre (secondaire / ghost). Aujourd'hui chaque composant réinvente sa variante boutonneuse :
- Bouton secondaire pill : [`StudioFamily.tsx:93`](apps/web/src/components/studio/StudioFamily.tsx#L93), [`StudioHero.tsx:130`](apps/web/src/components/studio/StudioHero.tsx#L130) — même 70 caractères de classes recopiés
- Bouton ghost icône : Header, CoverLightbox, Carousel — variantes ad-hoc

**Verdict.** ✅ OK pour le périmètre actuel. ⚠️ Si l'app continue à grandir : extraire un `<Button variant="primary|secondary|ghost" size="sm|md">` deviendra rentable.

**Recommandation.** Différée : à reconsidérer quand on aura 5+ duplications du même style boutonneux.

### 2.4 Iconographie — ⚠️ Mineur

**Constat.** **100% Lucide React** — librairie unique, aucun mélange (vérifié par grep : zéro import `react-icons`, `@heroicons`, `phosphor`). Excellent.

**Mais** : 109 occurrences de `size={N}` avec une dispersion forte :
- Tailles vues : 12, 13, 14, 15, 16, 18, 20, 22, 28, 36, 40, 44
- Pas de constante partagée — chaque dev pioche son nombre.
- Exemples : [`Header.tsx:103`](apps/web/src/components/Header.tsx#L103) `size={18}`, [`Header.tsx:178`](apps/web/src/components/Header.tsx#L178) `size={16}`, [`Footer.tsx:79`](apps/web/src/components/Footer.tsx#L79) `size={18}`.

**Verdict.** ⚠️ Mineur — défendable car contextuel (un chevron de chip vs un chevron de carousel ne mérite pas la même taille), mais l'écart `12 / 13 / 14 / 15 / 16` sur des contextes équivalents est gratuit.

**Recommandation.** Créer `apps/web/src/lib/icons.ts` :
```ts
export const ICON_SIZE = { xs: 12, sm: 14, md: 16, lg: 20, xl: 24, hero: 36 } as const;
```
Et remplacer progressivement. Pas urgent, mais améliore la lisibilité du code.

### 2.5 Gradients récurrents non extraits en tokens — ⚠️ Mineur

**Constat.** Quatre gradients de couleurs creators sont **dupliqués à l'identique** entre deux composants :

[`ContinueWatching.tsx:24-30`](apps/web/src/components/home/ContinueWatching.tsx#L24-L30) :
```ts
{ initials: "V", name: "Vykker", gradient: "linear-gradient(135deg, #ef4444, #f59e0b)" }
{ initials: "L", name: "Loot Vault", gradient: "linear-gradient(135deg, #10b981, #3b82f6)" }
{ initials: "K", name: "Kael", gradient: "linear-gradient(135deg, #6366f1, #a855f7)" }
```

[`FeaturedCreators.tsx:32-65`](apps/web/src/components/home/FeaturedCreators.tsx#L32-L65) : exactement les mêmes 4 gradients, 0 partage de constante.

**Verdict.** ⚠️ Mineur — duplication évidente, fragile (changer une couleur impose 2 fichiers).

**Recommandation.** Extraire dans [`apps/web/src/lib/colors.ts`](apps/web/src/lib/colors.ts) (qui existe déjà) un `CREATOR_GRADIENTS: Record<string, string>` partagé, ou mieux : laisser `Avatar`/`CreatorAvatar` calculer le gradient de façon déterministe à partir du nom (pattern déjà utilisé pour les couleurs d'initiales).

Les gradients vignette des cards ([`GameCard.tsx:109-110`](apps/web/src/components/GameCard.tsx#L109-L110), [`GameCardGrid.tsx:101-110`](apps/web/src/components/GameCardGrid.tsx#L101-L110), [`StudioGameCardGrid.tsx:64-73`](apps/web/src/components/studio/StudioGameCardGrid.tsx#L64-L73)) sont aussi triple-dupliqués. Idem : à extraire en classe utility ou en token CSS.

### 2.6 Espacements & grilles — ✅ OK

**Constat.** Utilisation cohérente de l'échelle Tailwind 8px-base. Constantes partagées dans [`apps/web/src/lib/dimensions.ts`](apps/web/src/lib/dimensions.ts) pour les valeurs critiques (HERO_HEIGHT, CARD_WIDTH, CAROUSEL_SCROLL_AMOUNT). Responsive `sm:`/`md:`/`lg:` appliqué mobile-first systématiquement (141 occurrences).

**Verdict.** ✅ OK. Aucune action.

### 2.7 Dark mode — ✅ OK

**Constat.** **100% dark mode assumé.** `<html data-theme="dark">` fixé en dur dans `index.html`, `@custom-variant dark` actif pour les classes `dark:` legacy ([`globals.css:3-7`](apps/web/src/styles/globals.css#L3-L7)). Décision explicitement documentée.

**Verdict.** ✅ OK — choix produit cohérent, pas un manque.

---

## 3. UX & interactions

### 3.1 États standardisés (loading / empty / error) — ✅ OK

**Constat.** Pattern centralisé :
- **Loading** : `Skeleton` + `SkeletonCard` partout (shimmer keyframe [`globals.css:164-167`](apps/web/src/styles/globals.css#L164-L167)). `GameDetailSkeleton` dédié pour la fiche jeu ([`GameDetailSkeleton.tsx:17`](apps/web/src/components/game-detail/GameDetailSkeleton.tsx#L17), avec `role="status" aria-label`).
- **Empty** : `EmptyState` réutilisé dans 5+ contextes différents ([`EmptyState.tsx:19-25`](apps/web/src/components/EmptyState.tsx#L19-L25)).
- **Error** : `EmptyState` détourné comme écran d'erreur. Pas de composant dédié, mais cohérent.

**Verdict.** ✅ OK pour les états in-page.

### 3.2 Toast (Sonner) peu utilisé — ⚠️ Mineur

**Constat.** Sonner est configuré ([`_layout.tsx:50-60`](apps/web/src/routes/_layout.tsx#L50-L60)) mais utilisé seulement à **4 endroits** : [`Header.tsx`](apps/web/src/components/Header.tsx), [`useBrowseFilters.ts`](apps/web/src/lib/useBrowseFilters.ts), [`login.tsx`](apps/web/src/routes/login.tsx), `_layout.tsx`.

Aucun helper centralisé du genre `toast.error(error)` / `toast.success(msg)` — chaque appel passe par `toast(...)` direct sans normalisation des variantes.

**Verdict.** ⚠️ Mineur — fonctionne, mais pas vraiment "système". Le jour où on voudra changer le style des toasts d'erreur, il faudra repasser sur chaque appel.

**Recommandation.** Créer `apps/web/src/lib/toast.ts` :
```ts
export const notify = {
  success: (msg: string) => toast.success(msg, { duration: 3000 }),
  error: (err: unknown) => toast.error(getErrorMessage(err), { duration: 5000 }),
  info: (msg: string) => toast(msg),
};
```

### 3.3 ErrorBoundary global absent — 🔴 Majeur

**Constat.** **Aucun `errorElement` configuré dans le router** ([`router.tsx`](apps/web/src/router.tsx) intégral lu), aucun `ErrorBoundary` React quelque part dans `src/` (grep confirmé : 0 hit). Si une route plante au render :
- React 19 démonte l'arbre depuis le shell — **page blanche complète**, plus de Header/Footer
- L'utilisateur n'a pas d'option "retour" sans rafraîchir
- Pas de capture d'erreur pour le monitoring (Sentry/Datadog/etc.)

**Verdict.** 🔴 Majeur — c'est le seul vrai manque structurel.

**Recommandation.** Ajouter un `errorElement` au niveau du `AppLayout` du router :
```tsx
{
  Component: AppLayout,
  errorElement: <RouteError />,  // EmptyState avec icône AlertTriangle + "Rafraîchir"
  children: [...]
}
```
Ou un `<ErrorBoundary>` qui wrap l'`<Outlet>` dans `_layout.tsx` (préserve Header/Footer). Compatible avec React Router v7 via `useRouteError()`.

### 3.4 Page transitions — ✅ OK

**Constat.** Fade-in CSS pur 0.15s ([`globals.css:190-195`](apps/web/src/styles/globals.css#L190-L195) + [`_layout.tsx:44`](apps/web/src/routes/_layout.tsx#L44) avec `key={location.pathname}`). Décision documentée pour **éviter** Framer Motion car il casserait le glassmorphism des sticky bars internes via le stacking context du `will-change`.

**Verdict.** ✅ OK — analyse architecturale fine, raison technique solide.

### 3.5 Scroll, sticky bars, breadcrumbs — ✅ OK

- `ScrollRestoration` géré ([`_layout.tsx:36`](apps/web/src/routes/_layout.tsx#L36)) avec doc inline expliquant le piège `preventScrollReset` pour les filtres in-page.
- `scroll-padding-top: 120px` ([`globals.css:132`](apps/web/src/styles/globals.css#L132)) compense le header + sticky nav pour les ancres.
- `GameSectionNav` scroll-spy avec `role="tablist"` + `role="tab"` + navigation clavier ([`GameSectionNav.tsx:58-81`](apps/web/src/components/game-detail/GameSectionNav.tsx#L58-L81)).
- `BackToTop` sticky fab.

**Verdict.** ✅ OK — niveau production-grade.

### 3.6 Hover/focus sur cards — ⚠️ Mineur

**Constat.** Bonne couverture **mais inégale**. Vu sur les cards :
- [`StudiosIndexListCard.tsx:31`](apps/web/src/components/studio/StudiosIndexListCard.tsx#L31) : `hover:-translate-y-px hover:border-white/10 hover:bg-bg-card focus-visible:ring-2`
- [`FranchisesIndexListCard.tsx:31`](apps/web/src/components/franchise/FranchisesIndexListCard.tsx#L31) : **classes identiques** copiées — bonne cohérence
- [`StudiosIndexTopCard.tsx:29`](apps/web/src/components/studio/StudiosIndexTopCard.tsx#L29) : `hover:-translate-y-0.5` (note le `0.5` au lieu de `px`) — inconsistance mini

Mais : `GameCard` / `GameCardGrid` n'utilisent pas le translate hover, juste `hover:scale-[1.02]` (à vérifier). Le pattern n'est pas verrouillé par une utility, c'est de la copie/colle.

**Verdict.** ⚠️ Mineur — visuel reste cohérent mais le système n'est pas formalisé.

**Recommandation.** Créer 1-2 utilities Tailwind dans `globals.css` :
```css
.card-hover { @apply transition-[border-color,background-color,transform] duration-200 hover:-translate-y-px hover:border-white/10 hover:bg-bg-card focus-visible:ring-2 focus-visible:ring-accent-to/60; }
```
À appliquer sur les 5+ wrappers de cards.

### 3.7 États "stale" / refetch — ✅ OK

**Constat.** Géré via TanStack Query natif (`isLoading`, `isError`, `isStale`, `isFetchingNextPage`). UX d'attente du refetch sur fiche jeu cohérente. Pas de pattern "spinner overlay" cassant.

**Verdict.** ✅ OK.

---

## 4. Accessibilité

### 4.1 Focus-visible — ✅ OK (révision de l'audit précédent)

**Constat.** L'audit initial disait "seulement 27 instances → pas assez" — c'était **trompeur**. En réalité :

[`globals.css:212-219`](apps/web/src/styles/globals.css#L212-L219) :
```css
button:focus-visible, a:focus-visible, input:focus-visible, [tabindex]:focus-visible {
  outline: 2px solid var(--color-accent-to);
  outline-offset: 2px;
  border-radius: 6px;
}
```

→ **TOUS les `button`, `a`, `input`, et éléments `tabindex` ont un focus ring par défaut.**

Les 24 utilisations explicites dans les composants sont des **renforcements** (couleur différente, offset spécifique, ring-2 par-dessus l'outline). Cas où c'est utile : checkbox personnalisée via `peer-focus-visible` ([`CheckboxListSection.tsx:135`](apps/web/src/components/browse/sections/CheckboxListSection.tsx#L135)), input avec border-color custom ([`StudiosIndexPage.tsx:178`](apps/web/src/components/StudiosIndexPage.tsx#L178)).

**Trou potentiel :** les wrappers `<div onClick={...}>` (sans `role=button` ni `tabindex`) ne reçoivent pas le ring. À vérifier au cas par cas, mais l'usage de `<button>` / `<Link>` est systématique dans les composants lus.

**Verdict.** ✅ OK. L'audit initial avait sous-estimé la solution globale.

### 4.2 Contrastes — ⚠️ Mineur (documenté)

**Constat.** Le ratio de `--color-text-faint` (#4d4d52) sur fond `--color-bg` (#0a0a0a) est **~3.2:1**, sous le seuil WCAG AA (4.5:1 pour le texte normal).

**Mais** : la décision est **explicitement documentée et bornée** ([`globals.css:46-50`](apps/web/src/styles/globals.css#L46-L50)) :
> `text-faint` : encore un cran sous `text-dim`, pour les séparateurs "·" entre items de méta, les hints très discrets. **Sous le seuil AA pour de la lecture courante, OK pour de la déco (pas de texte significatif rendu uniquement en faint).**

Token `--color-text-dim` (#707074) sur fond #0a0a0a = ~5:1 → AA ✓ (commenté en ligne 44).

**Verdict.** ⚠️ Mineur — décision responsable mais à valider en revue manuelle : aucun texte significatif ne doit dépendre uniquement de `text-faint`. Idéalement à vérifier visuellement.

**Recommandation.** Audit visuel rapide en grep `text-faint` pour confirmer qu'il n'y a aucun texte sémantique critique en faint (titres, prix, statuts).

### 4.3 Sémantique HTML — ✅ OK

**Constat.** Bons landmarks :
- `<main>` dans [`_layout.tsx:38`](apps/web/src/routes/_layout.tsx#L38)
- `<footer>` dans [`Footer.tsx`](apps/web/src/components/Footer.tsx)
- `<nav>` dans Header
- `<h1>`, `<h2>`, `<h3>` hiérarchisés
- `<dt>`/`<dd>` utilisés pour les définitions ([`FranchisesIndexPage.tsx:288-291`](apps/web/src/components/FranchisesIndexPage.tsx#L288-L291))

**Verdict.** ✅ OK.

### 4.4 ARIA — ✅ OK

**Constat.** **273 occurrences d'`aria-`** dans `src/components/` et `src/routes/`. Roles employés correctement :
- `dialog` ([`CoverLightbox.tsx:134`](apps/web/src/components/CoverLightbox.tsx#L134), [`GlobalSearch.tsx:316`](apps/web/src/components/GlobalSearch.tsx#L316), [`FilterSheet.tsx:65`](apps/web/src/components/browse/FilterSheet.tsx#L65))
- `listbox` + `option` ([`GlobalSearchResults.tsx:83`](apps/web/src/components/search/GlobalSearchResults.tsx#L83), [`SortMenu.tsx:96-107`](apps/web/src/components/browse/SortMenu.tsx#L96-L107))
- `tablist` + `tab` ([`HomeHero.tsx:311-320`](apps/web/src/components/home/HomeHero.tsx#L311-L320), [`GameSectionNav.tsx:69-81`](apps/web/src/components/game-detail/GameSectionNav.tsx#L69-L81))
- `status` ([`LoadingSpinner.tsx:53`](apps/web/src/components/LoadingSpinner.tsx#L53))
- `toolbar` + `group` ([`StudioGamesToolbar.tsx:70-122`](apps/web/src/components/studio/StudioGamesToolbar.tsx#L70-L122))
- `presentation` sur les décoratifs ([`BlurhashBackground.tsx:68`](apps/web/src/components/BlurhashBackground.tsx#L68))
- `img` + `aria-label` pour les badges visuels ([`StudioStatusBadge.tsx:85`](apps/web/src/components/studio/StudioStatusBadge.tsx#L85))

`aria-haspopup`, `aria-expanded`, `aria-selected`, `aria-controls` utilisés correctement dans les menus.

**Verdict.** ✅ OK — niveau de soin remarquable.

### 4.5 Alt text images — ✅ OK

**Constat.** `GameImage.tsx`, `CreatorAvatar.tsx`, `ReleaseCard.tsx` ont des `alt` explicites. `BlurhashBackground` est marqué `aria-hidden + role=presentation` (purement décoratif).

**Verdict.** ✅ OK.

### 4.6 Navigation clavier dropdown Header — ✅ OK

**Constat.** [`Header.tsx:48-80`](apps/web/src/components/Header.tsx#L48-L80) gère le focus restoration (close → focus revient sur le trigger). Escape close le menu. Click outside ferme aussi.

**Verdict.** ✅ OK — patterns à jour.

### 4.7 Tests a11y automatisés — ❌ Manquant

**Constat.** Pas de `vitest-axe`, `jest-axe` ou `playwright-a11y` dans les deps. Les tests RTL vérifient le DOM mais pas les violations a11y.

**Verdict.** ❌ Manquant — non-bloquant mais souhaitable pour figer la qualité actuelle.

**Recommandation.** Ajouter `vitest-axe` et un test par route majeure :
```ts
expect(await axe(container)).toHaveNoViolations();
```

### 4.8 `prefers-reduced-motion` — ✅ OK

**Constat.** Respecté en CSS ([`globals.css:202-207`](apps/web/src/styles/globals.css#L202-L207)) et côté Framer Motion (mention dans la doc inline). Animations CSS pures coupées à 0.01ms si reduced.

**Verdict.** ✅ OK.

---

## 5. Qualité code React

### 5.1 Architecture — ✅ OK

```
src/
├── components/       84 fichiers + sous-dossiers métier (browse, game-detail, studio, franchise, creator, home, search)
├── routes/           routes file-based React Router 7
├── lib/              hooks personnalisés + utilitaires (cn, dates, dimensions, useBrowseFilters, etc.)
├── api/              client HTTP custom + queries
├── styles/           globals.css uniquement
├── tests/            structure miroir, 93 fichiers, MSW
├── auth/             store + helpers
└── home/             store + helpers métier home
```

**Verdict.** ✅ OK — séparation propre, sous-dossiers métier dans `components/` parfaitement justifiés.

### 5.2 Fetch de données — ✅ OK (exemplaire)

**Constat.** **TanStack Query v5** + client custom ([`api/client.ts`](apps/web/src/api/client.ts)) avec retry transparent 401 → refresh token, déduplication des refresh concurrents. Types via `@gamestackr/api-types` (génération OpenAPI monorepo). `ApiError` custom avec `status` + `body`.

**Verdict.** ✅ OK — architecture API niveau senior.

### 5.3 TypeScript — ✅ OK (avec nuance)

**Constat.** Strict mode + `noUncheckedIndexedAccess` + `noImplicitOverride`. Alias `@/*` configuré. 281 `any` dans `src/tests/` — typique des factories de tests (les objets de fixture sont volontairement partiels). Code source applicatif : ~0 `any` visible.

**Verdict.** ✅ OK. La nuance des `any` en tests est défendable (factories Zod seraient mieux mais l'ROI est faible).

### 5.4 Memoization — ✅ OK

**Constat.** `memo()` posé là où c'est utile (`GameCard`, `GameCardGrid` — grilles 200+ items). `useCallback` + `useEffect` propres. Pas de sur-memoization.

**Verdict.** ✅ OK.

### 5.5 Images — ✅ OK (exemplaire)

**Constat.** `GameImage.tsx` est un cas d'école :
- `<picture>` AVIF/WebP + fallback
- `srcset` + `sizes` via `buildVariantSrcset`
- `loading="lazy"` + `fetchPriority="high"` conditionnel
- Blurhash placeholder + fade-in sur load

**Verdict.** ✅ OK.

### 5.6 Code splitting — ✅ OK

**Constat.** Toutes les routes pages lazy-loaded via `lazyDefault()` ([`router.tsx:7-9`](apps/web/src/router.tsx#L7-L9)). Shell (layout + login) eager.

**Verdict.** ✅ OK.

### 5.7 Composants volumineux — ⚠️ À surveiller

**Constat.** Top 10 :
1. [`HomeHero.tsx`](apps/web/src/components/home/HomeHero.tsx) — 458 lignes
2. [`CreatorPlaylistsSection.tsx`](apps/web/src/components/creator/CreatorPlaylistsSection.tsx) — 441 lignes
3. [`GlobalSearch.tsx`](apps/web/src/components/GlobalSearch.tsx) — 440 lignes
4. [`GameMetaSidebar.tsx`](apps/web/src/components/game-detail/GameMetaSidebar.tsx) — 322 lignes
5. [`GameHero.tsx`](apps/web/src/components/game-detail/GameHero.tsx) — 302 lignes
6. [`StudiosIndexPage.tsx`](apps/web/src/components/StudiosIndexPage.tsx) — 301 lignes
7. [`FranchisesIndexPage.tsx`](apps/web/src/components/FranchisesIndexPage.tsx) — 296 lignes
8. [`Header.tsx`](apps/web/src/components/Header.tsx) — 282 lignes
9. [`SectionDetails.tsx`](apps/web/src/components/game-detail/SectionDetails.tsx) — 272 lignes
10. [`FranchiseHubPage.tsx`](apps/web/src/components/franchise/FranchiseHubPage.tsx) — 262 lignes

Aucun ne dépasse 500 lignes, et les plus gros sont des écrans avec beaucoup de logique légitime (carousel auto-rotate, recherche multi-source, etc.). `StudiosIndexPage` et `FranchisesIndexPage` sont d'ailleurs **quasi-identiques** (cf. 5.10 ci-dessous).

**Verdict.** ⚠️ À surveiller — pas critique aujourd'hui, mais `HomeHero` 458 lignes est à la limite. Sa découpe en sous-composants `HeroSlide`, `HeroPagination`, `HeroProgress` serait saine.

### 5.8 `useAuthStore` mort — ⚠️ Mineur

**Constat.** [`auth/store.ts:1-9`](apps/web/src/auth/store.ts#L1-L9) admet explicitement :
> WHY : présent par cohérence avec mobile/, mais **largement obsolète côté web** — TanStack Query (`useMe`) est la source de vérité. Ce store n'est plus appelé par aucun composant actif. **À nettoyer en phase 4 (refacto) ou à réutiliser**.

**Verdict.** ⚠️ Mineur — c'est de la dette consciente. À supprimer ou réaffecter.

**Recommandation.** Soit suppression du fichier + des tests `auth.test.ts`, soit réaffectation pour un état UI auth (menu pre-open, transition login state). Verbaliser le choix.

### 5.9 Tests — ✅ OK (avec nuance)

**Constat.** 93 fichiers de test, Vitest 3 + RTL + MSW 2. Setup avec mocks `IntersectionObserver`, `ResizeObserver`, `localStorage`, `matchMedia`. Coverage 85% (visible dans les commits récents). Structure miroir `tests/components/X.test.tsx` ↔ `components/X.tsx`.

**Manque :** pas d'e2e Playwright. Acceptable pour ce périmètre, mais utile à terme pour les flows critiques (auth, browse + filtre, fiche jeu + scroll-spy).

**Verdict.** ✅ OK. ❌ Manquant : tests a11y automatisés (déjà mentionné en 4.7).

### 5.10 Réutilisation — ⚠️ Mineur

**Constat.** [`StudiosIndexPage.tsx`](apps/web/src/components/StudiosIndexPage.tsx) (301 lignes) et [`FranchisesIndexPage.tsx`](apps/web/src/components/FranchisesIndexPage.tsx) (296 lignes) sont **quasi-identiques** :
- Même structure (hero + search + top cards + letter sections)
- Mêmes classes Tailwind copiées-collées (input search à 70+ caractères de classes identiques entre [`StudiosIndexPage.tsx:178`](apps/web/src/components/StudiosIndexPage.tsx#L178) et [`FranchisesIndexPage.tsx:182`](apps/web/src/components/FranchisesIndexPage.tsx#L182))
- Même pattern statistiques (`<dt>`/`<dd>` aux lignes 288-291 vs 293-296)

[`TaxonomyIndexPage.tsx`](apps/web/src/components/TaxonomyIndexPage.tsx) existe déjà — mais ne semble pas être utilisé pour ces deux pages.

**Verdict.** ⚠️ Mineur — duplication évidente, ratio code-réutilisable/effort élevé.

**Recommandation.** Extraire un composant générique `<TaxonomyIndexPage type="studios|franchises" />` ou enrichir `TaxonomyIndexPage` pour absorber les deux cas. Économie : ~250 lignes.

### 5.11 Nommage, imports, dette — ✅ OK

- PascalCase composants, camelCase hooks/utils — strict
- Props booléennes préfixées `is`/`has` — cohérent
- Alias `@/` à 82% des imports (361 absolus / 81 relatifs)
- **0 TODO/FIXME/HACK/console.log dans le code source** (vérifié)
- 0 fichier `.old` / `.skip`
- Commentaires riches mais ciblés (pattern WHY/STRUCTURE/DEPS récurrent)

**Verdict.** ✅ OK — codebase exemplairement propre.

---

## 6. Manques fondamentaux

Ce que je considère vraiment "manquant" (pas juste "à améliorer") :

1. **ErrorBoundary global** (cf. 3.3) — 🔴 vrai trou
2. **Tests a11y automatisés** (cf. 4.7) — ❌ pas catastrophique mais souhaitable
3. **Documentation `DESIGN_TOKENS.md`** — ❌ pas indispensable mais utile à l'onboarding
4. **`<Button>` standalone neutre** — différé, à reconsidérer plus tard

**Non-manques explicites :** Light mode (choix produit assumé), e2e Playwright (acceptable pour le périmètre), Light/heavy components split (les gros composants sont justifiés).

---

## 7. Backlog priorisé

Trié par ratio impact / effort. Effort : S (<2h), M (2-8h), L (>8h). Impact : F (faible) / M (moyen) / Fort.

| # | Chantier | Axe | Effort | Impact | Fichiers concernés |
|---|---|---|---|---|---|
| 1 | Ajouter `errorElement` au router + composant `RouteError` | UX | M | **Fort** | [`router.tsx`](apps/web/src/router.tsx), nouveau `components/RouteError.tsx` |
| 2 | Échelle typographique nommée (Tailwind + utilities CSS) | Design | M | **Fort** | [`globals.css`](apps/web/src/styles/globals.css), `tailwind.config.*`, migration ~80 sites |
| 3 | Extraire `TaxonomyIndexPage` générique (Studios/Franchises) | Code | M | Moyen | [`StudiosIndexPage.tsx`](apps/web/src/components/StudiosIndexPage.tsx), [`FranchisesIndexPage.tsx`](apps/web/src/components/FranchisesIndexPage.tsx), [`TaxonomyIndexPage.tsx`](apps/web/src/components/TaxonomyIndexPage.tsx) |
| 4 | Helper `notify` centralisé pour Sonner | UX | S | Moyen | nouveau `lib/toast.ts`, 4 sites d'appels |
| 5 | Constantes `ICON_SIZE` + migration progressive | Design | M | Moyen | nouveau `lib/icons.ts`, ~109 sites |
| 6 | Extraire `CREATOR_GRADIENTS` partagés | Design | S | F | [`ContinueWatching.tsx`](apps/web/src/components/home/ContinueWatching.tsx), [`FeaturedCreators.tsx`](apps/web/src/components/home/FeaturedCreators.tsx) |
| 7 | Utility `.card-hover` pour les wrappers de cards | Design | S | Moyen | [`globals.css`](apps/web/src/styles/globals.css), 5-6 cards |
| 8 | Supprimer `useAuthStore` (ou le réaffecter) | Code | S | F | [`auth/store.ts`](apps/web/src/auth/store.ts), `tests/stores/auth.test.ts` |
| 9 | Tests a11y `vitest-axe` sur routes majeures | A11y | M | Moyen | nouvelles deps + 5-6 tests |
| 10 | Découper `HomeHero` (458 l) en sous-composants | Code | M | F | [`HomeHero.tsx`](apps/web/src/components/home/HomeHero.tsx) |
| 11 | Audit visuel `text-faint` (s'assurer rien de sémantique) | A11y | S | F | grep + revue manuelle |
| 12 | Documentation `DESIGN_TOKENS.md` | Design | S | F | nouveau doc |

---

## Mot de la fin

Le projet est **mature et bien tenu** — la barre de qualité est haute. Les améliorations identifiées sont des polishings, pas des fixes structurels. Le seul vrai manque est l'**ErrorBoundary** (chantier #1). Les chantiers #2 et #3 ont le meilleur ratio impact/effort si on veut un coup de pinceau "design system" qui se voit dans le code.

**Ne pas surreact** : la majorité des "écarts" listés (tailles d'icônes, classes Tailwind dupliquées, etc.) sont **acceptables tant que l'équipe est petite et le périmètre tient en tête**. Ils deviennent des problèmes au moment où un nouveau dev arrive ou quand on veut changer un détail global. À traiter au rythme du projet, pas en panique.
