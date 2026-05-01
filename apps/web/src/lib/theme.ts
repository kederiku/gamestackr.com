/**
 * Constantes de theme partagées (libs qui ne lisent pas Tailwind, transitions JS, etc.).
 * `COLORS` reste exporté pour rétro-compatibilité et pointe vers la palette dark.
 */

export const GRADIENT_COLORS_LIGHT = ["#2563eb", "#9333ea"] as const;
export const GRADIENT_COLORS_DARK = ["#3b82f6", "#a855f7"] as const;
export const GRADIENT_COLORS = GRADIENT_COLORS_DARK;
export const GRADIENT_CSS_LIGHT = "linear-gradient(135deg, #2563eb 0%, #9333ea 100%)";
export const GRADIENT_CSS_DARK = "linear-gradient(135deg, #3b82f6 0%, #a855f7 100%)";
export const GRADIENT_CSS = GRADIENT_CSS_DARK;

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
} as const;

export const LIGHT_COLORS = {
  bg: "#ffffff",
  bgElevated: "#f4f4f5",
  bgCard: "#fafafa",
  bgChip: "#e4e4e7",
  bgChipActive: "#d4d4d8",
  bgDivider: "#e4e4e7",
  accent: "#7c3aed",
  accentFrom: "#2563eb",
  accentTo: "#9333ea",
  accentMuted: "#ddd6fe",
  text: "#18181b",
  textMuted: "#52525b",
  textDim: "#a1a1aa",
} as const;

export type Palette = typeof DARK_COLORS;

/** Rétro-compatibilité : pointe vers la palette dark. */
export const COLORS = DARK_COLORS;
