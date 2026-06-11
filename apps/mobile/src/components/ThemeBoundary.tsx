import { vars } from "nativewind";
import type { ReactNode } from "react";
import { View } from "react-native";
import { DARK_COLORS, LIGHT_COLORS, type Palette } from "@/lib/theme";
import { useEffectiveColorScheme } from "@/lib/useThemeSync";

function hexToRgb(hex: string): string {
  const c = hex.replace("#", "");
  const r = Number.parseInt(c.substring(0, 2), 16);
  const g = Number.parseInt(c.substring(2, 4), 16);
  const b = Number.parseInt(c.substring(4, 6), 16);
  return `${r} ${g} ${b}`;
}

function paletteToVars(p: Palette) {
  return vars({
    "--color-bg": hexToRgb(p.bg),
    "--color-bg-elevated": hexToRgb(p.bgElevated),
    "--color-bg-card": hexToRgb(p.bgCard),
    "--color-bg-chip": hexToRgb(p.bgChip),
    "--color-bg-chip-active": hexToRgb(p.bgChipActive),
    "--color-bg-divider": hexToRgb(p.bgDivider),
    "--color-accent": hexToRgb(p.accent),
    "--color-accent-from": hexToRgb(p.accentFrom),
    "--color-accent-to": hexToRgb(p.accentTo),
    "--color-accent-muted": hexToRgb(p.accentMuted),
    "--color-text": hexToRgb(p.text),
    "--color-text-muted": hexToRgb(p.textMuted),
    "--color-text-dim": hexToRgb(p.textDim),
    "--color-success": hexToRgb(p.success),
    "--color-danger": hexToRgb(p.danger),
    "--color-warning": hexToRgb(p.warning),
  });
}

const LIGHT_VARS = paletteToVars(LIGHT_COLORS);
const DARK_VARS = paletteToVars(DARK_COLORS);

/**
 * Injecte les CSS variables de la palette active au runtime via nativewind/vars().
 * Tous les descendants peuvent consommer `bg-bg`, `text-text-muted`, etc., qui
 * sont définis comme `rgb(var(--color-X) / <alpha-value>)` dans tailwind.config.js.
 *
 * À monter une seule fois au root layout, autour du Stack.
 */
export function ThemeBoundary({ children }: { children: ReactNode }) {
  const scheme = useEffectiveColorScheme();
  const themeVars = scheme === "dark" ? DARK_VARS : LIGHT_VARS;
  return <View style={[{ flex: 1 }, themeVars]}>{children}</View>;
}
