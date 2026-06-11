/**
 * Constantes de theme partagées (libs qui ne lisent pas Tailwind, transitions JS, etc.).
 *
 * Chaque palette (light / dark) est dérivée pour rester cohérente entre :
 *   - les classes Tailwind (via tailwind.config.js qui consomme les CSS vars)
 *   - les usages JS-side (icons lucide-react-native, RefreshControl tintColor, etc.)
 *
 * Pour les usages JS-side, préférer `useColors()` qui retourne la palette active.
 * `COLORS` reste exporté pour rétro-compatibilité et pointe vers la palette dark.
 */

export const GRADIENT_COLORS_LIGHT = ["#2563eb", "#9333ea"] as const;
export const GRADIENT_COLORS_DARK = ["#3b82f6", "#a855f7"] as const;
export const GRADIENT_COLORS = GRADIENT_COLORS_DARK;
export const GRADIENT_START = { x: 0, y: 0 } as const;
export const GRADIENT_END = { x: 1, y: 1 } as const;

/** Radius tokens nommés sémantiquement (parité avec les --radius-* CSS web).
 * Centraliser ces valeurs élimine les magic numbers dans les `borderRadius:
 * N` inline et permet d'ajuster globalement le design system.
 *
 * Pour les classes NativeWind (`rounded-xl` etc.) on garde Tailwind par
 * défaut — RADIUS s'applique aux styles inline RN qui ne passent pas par
 * NativeWind (Image, LinearGradient, Pressable cover, etc.). */
export const RADIUS = {
  /** Petit grain : drapeaux pays, mini-icônes (1-2px). */
  micro: 2,
  /** Thumbnails, age rating logos (4px). */
  small: 4,
  /** Boutons, covers vidéo, skeletons (6-8px). */
  button: 8,
  /** Cards, surfaces élevées (12px). */
  card: 12,
  /** Modals, sheets (16px). */
  modal: 16,
  /** Pill / cercle parfait (chips, avatars). */
  pill: 9999,
} as const;

/** Durées d'animation centralisées (ms). Évite l'inconsistance entre les
 * `FadeIn.duration(300)`, `withTiming({ duration: 1200 })`, etc. dispersés.
 * Échelle inspirée des Material Design motion guidelines :
 * - fast (180)   : feedback immédiat (toast slide, tap)
 * - normal (300) : transitions standards (fade entry, expand)
 * - slow (1200)  : boucles continues (shimmer, pulse) */
export const ANIMATION_DURATIONS = {
  fast: 180,
  normal: 300,
  slow: 1200,
} as const;

/** Tokens de shadow theme-aware (équivalent du --shadow-card / --shadow-popover
 * web T5). Sur mobile, RN expose iOS shadow* + Android elevation séparément.
 *
 * Light mode : alpha doux (0.1) — l'image se détache déjà sur le bg blanc.
 * Dark mode : alpha plus opaque (0.5+) — sur fond #0a0a0a, une ombre alpha
 * 0.1 est invisible.
 *
 * Consommer via `useShadow('card' | 'popover')` dans useThemeSync. */
type ShadowToken = {
  shadowColor: string;
  shadowOpacity: number;
  shadowRadius: number;
  shadowOffset: { width: number; height: number };
  elevation: number;
};

export const SHADOWS_LIGHT = {
  card: {
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  popover: {
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
} as const satisfies Record<string, ShadowToken>;

export const SHADOWS_DARK = {
  card: {
    shadowColor: "#000",
    shadowOpacity: 0.5,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  popover: {
    shadowColor: "#000",
    shadowOpacity: 0.6,
    shadowRadius: 25,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
} as const satisfies Record<string, ShadowToken>;

export type ShadowName = keyof typeof SHADOWS_LIGHT;

export const DARK_COLORS = {
  bg: "#0a0a0a",
  bgElevated: "#161616",
  bgCard: "#1c1c1c",
  bgChip: "#262626",
  bgChipActive: "#3b3b3b",
  bgDivider: "#2a2a2a",
  accent: "#7c3aed",
  accentFrom: "#3b82f6",
  accentTo: "#a855f7",
  accentMuted: "#3730a3",
  text: "#f5f5f5",
  textMuted: "#a3a3a3",
  textDim: "#525252",
  // Tokens semantic — utilisés par Toast (success / danger) et indicateurs.
  success: "#22c55e", // green-500 : contraste OK sur dark bg.
  danger: "#ef4444", // red-500.
  // Avertissement non-critique : force mdp "moyen", badges "en attente".
  // Ambre #f59e0b ≈ 9:1 sur #0a0a0a (AAA). Distinct du violet brand.
  warning: "#f59e0b",
} as const;

export const LIGHT_COLORS = {
  bg: "#ffffff",
  bgElevated: "#f4f4f5", // zinc-100
  bgCard: "#fafafa", // zinc-50
  bgChip: "#e4e4e7", // zinc-200
  bgChipActive: "#d4d4d8", // zinc-300
  bgDivider: "#e4e4e7", // zinc-200
  accent: "#7c3aed", // violet-600 (inchangé, contraste OK sur blanc)
  accentFrom: "#2563eb", // blue-600 (plus dark pour contraste)
  accentTo: "#9333ea", // purple-600 (plus dark)
  accentMuted: "#ddd6fe", // violet-200
  text: "#18181b", // zinc-900
  textMuted: "#52525b", // zinc-600
  textDim: "#a1a1aa", // zinc-400
  // Variantes plus foncées en light mode pour le contraste sur fond blanc.
  success: "#16a34a", // green-600
  danger: "#dc2626", // red-600
  warning: "#d97706", // amber-600 — plus foncé pour contraste sur fond blanc.
} as const;

/** Palette générique : mêmes clés mais valeurs string (pas hex literal). */
export type Palette = { readonly [K in keyof typeof DARK_COLORS]: string };

/** Rétro-compatibilité : pointe vers la palette dark. Préférer `useColors()`. */
export const COLORS = DARK_COLORS;
