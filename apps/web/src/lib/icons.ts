/**
 * Échelle de tailles d'icônes Lucide partagée.
 *
 * WHY : 100+ usages de `size={N}` ad-hoc avec des valeurs ~12 / 13 / 14 / 15
 *   / 16 / 18 / 20 / 22 / 28 / 36 / 40 / 44 sans système cohérent. Cette
 *   échelle nommée centralise les valeurs autorisées pour qu'un dev ne
 *   tape pas `size={15}` quand `size={14}` ferait l'affaire. Pattern
 *   `space-scale` mais pour les icônes.
 * USAGE : `<X size={ICON_SIZE.sm} />` au lieu de `<X size={14} />`.
 *
 *   - `xs` (12) : chevrons compacts en chip, badges inline
 *   - `sm` (14) : breadcrumbs, trailing chip, indicateurs secondaires
 *   - `md` (16) : boutons header, dropdown menu items, inputs leading
 *   - `lg` (18) : logo gamepad header/footer, searchbar leading
 *   - `xl` (20) : burger menu, back-to-top, gros boutons icône
 *   - `2xl` (22) : flèches carousel, play overlay card
 *   - `3xl` (28) : flèches lightbox, gros chevrons immersifs
 *   - `hero` (36) : empty state, logo login, illustrations
 *
 * MIGRATION : nouveau code → utiliser ces constantes. Migration progressive
 *   du legacy à faire au passage (pas de grand sweep mécanique — chaque
 *   touch d'un composant qui contient un `size={N}` raw remplace).
 */
export const ICON_SIZE = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 20,
  "2xl": 22,
  "3xl": 28,
  hero: 36,
} as const;

export type IconSizeKey = keyof typeof ICON_SIZE;
