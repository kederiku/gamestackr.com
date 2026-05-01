import { colorScheme, useColorScheme } from "nativewind";
import { useEffect } from "react";
import { usePreferencesStore } from "./preferences";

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
