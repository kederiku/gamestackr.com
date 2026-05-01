import { colorScheme, useColorScheme } from "nativewind";
import { useEffect } from "react";
import { usePreferencesStore } from "./preferences";
import { DARK_COLORS, LIGHT_COLORS, type Palette } from "./theme";

/**
 * Synchronise NativeWind avec le réglage `themeMode` du store de prefs.
 * NativeWind gère lui-même le suivi de `Appearance` quand on lui passe
 * "system", donc pas besoin de listener custom.
 *
 * À monter une fois au root layout.
 */
export function useThemeSync() {
  const themeMode = usePreferencesStore((s) => s.themeMode);
  const hydrated = usePreferencesStore((s) => s.hydrated);

  useEffect(() => {
    if (!hydrated) return;
    colorScheme.set(themeMode);
  }, [themeMode, hydrated]);
}

/**
 * Retourne le scheme effectivement actif ("light" | "dark"), même quand
 * le réglage utilisateur est "system". Utile pour StatusBar / icons /
 * tout consumer JS qui doit refléter le rendu visuel courant.
 */
export function useEffectiveColorScheme(): "light" | "dark" {
  const { colorScheme: scheme } = useColorScheme();
  return scheme === "light" ? "light" : "dark";
}

/**
 * Retourne la palette de couleurs active. À utiliser pour les usages
 * JS-side (color={...} sur lucide-react-native, tintColor de RefreshControl,
 * placeholderTextColor, backgroundColor inline…).
 *
 * Pour les classes Tailwind, préférer les tokens (`bg-bg`, `text-text-muted`,
 * etc.) qui sont automatiquement résolus via les CSS vars.
 */
export function useColors(): Palette {
  const scheme = useEffectiveColorScheme();
  return scheme === "dark" ? DARK_COLORS : LIGHT_COLORS;
}
