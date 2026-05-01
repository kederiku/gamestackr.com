import { useSyncExternalStore } from "react";

export type ThemeMode = "system" | "light" | "dark";
export type EffectiveTheme = "light" | "dark";

const STORAGE_KEY = "gamestackr.theme.v1";
const META_THEME_COLOR = { dark: "#0a0a0a", light: "#ffffff" } as const;

function readMode(): ThemeMode {
  if (typeof localStorage === "undefined") return "system";
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw === "light" || raw === "dark" ? raw : "system";
}

function writeMode(value: ThemeMode) {
  if (typeof localStorage === "undefined") return;
  if (value === "system") localStorage.removeItem(STORAGE_KEY);
  else localStorage.setItem(STORAGE_KEY, value);
}

function systemPrefersDark(): boolean {
  return (
    typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

function effectiveFor(mode: ThemeMode): EffectiveTheme {
  if (mode === "light") return "light";
  if (mode === "dark") return "dark";
  return systemPrefersDark() ? "dark" : "light";
}

function applyToDocument(effective: EffectiveTheme) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", effective);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", META_THEME_COLOR[effective]);
}

// --- Subscribers (mode + effective) ----------------------------------------

const listeners = new Set<() => void>();
let mode: ThemeMode = readMode();
let effective: EffectiveTheme = effectiveFor(mode);

function notify() {
  for (const l of listeners) l();
}

function recompute() {
  effective = effectiveFor(mode);
  applyToDocument(effective);
  notify();
}

// Listen prefers-color-scheme changes (only matters when mode === "system").
if (typeof window !== "undefined") {
  const mql = window.matchMedia("(prefers-color-scheme: dark)");
  mql.addEventListener("change", () => {
    if (mode === "system") recompute();
  });
}

// Apply right away (covers cases where the static <html data-theme="dark"> in
// index.html doesn't match the persisted user choice).
applyToDocument(effective);

export function setThemeMode(value: ThemeMode) {
  mode = value;
  writeMode(value);
  recompute();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

const getModeSnapshot = () => mode;
const getEffectiveSnapshot = () => effective;

/** Mode utilisateur (system / light / dark). À utiliser pour l'UI du toggle. */
export function useThemeMode(): ThemeMode {
  return useSyncExternalStore(subscribe, getModeSnapshot, getModeSnapshot);
}

/** Thème effectivement appliqué (light / dark). À utiliser pour les composants
 *  qui ont besoin de connaître le rendu actuel (ex. Sonner, gradients). */
export function useEffectiveTheme(): EffectiveTheme {
  return useSyncExternalStore(subscribe, getEffectiveSnapshot, getEffectiveSnapshot);
}
