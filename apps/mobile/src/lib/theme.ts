/** Constantes de theme partagées (notamment pour les libs qui ne lisent pas Tailwind). */

export const GRADIENT_COLORS = ["#3b82f6", "#a855f7"] as const;
export const GRADIENT_START = { x: 0, y: 0 } as const;
export const GRADIENT_END = { x: 1, y: 1 } as const;

export const COLORS = {
  bg: "#0a0a0a",
  bgElevated: "#161616",
  bgCard: "#1c1c1c",
  bgChip: "#262626",
  accent: "#7c3aed",
  accentFrom: "#3b82f6",
  accentTo: "#a855f7",
  text: "#f5f5f5",
  textMuted: "#a3a3a3",
  textDim: "#525252",
} as const;
