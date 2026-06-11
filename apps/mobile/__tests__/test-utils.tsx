/**
 * Utilitaires de test partagés pour la suite mobile (Jest + RNTL).
 *
 * POURQUOI ce fichier existe :
 * Avant sa création, chaque fichier de test dupliquait :
 *   - la constante SAFE_AREA_METRICS (15 occurrences identiques)
 *   - un wrapper SafeAreaProvider (15 occurrences)
 *   - jest.mock("expo-router", ...) avec des shapes divergentes (16 fichiers)
 *
 * On centralise ici le boilerplate de rendu et les références aux spies
 * du mock expo-router global (défini dans jest.setup.ts). Les tests qui
 * ont besoin d'un comportement expo-router spécifique (useLocalSearchParams,
 * useSegments, etc.) surchargent jest.mock("expo-router", ...) localement —
 * le mock local écrase le mock global pour ce fichier uniquement.
 *
 * Usage type :
 *   import { renderWithProviders, mockRouter } from "./test-utils";
 *   // mockRouter.push / .replace / .back sont des jest.fn() remis à zéro
 *   // automatiquement en beforeEach (via jest.setup.ts).
 *   expect(mockRouter.replace).toHaveBeenCalledWith("/login");
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react-native";
import type { ReactElement, ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "@/components/Toast";

// ─── SAFE_AREA_METRICS ───────────────────────────────────────────────────────
// Métriques initiales pour SafeAreaProvider : requis par tout composant qui
// appelle useSafeAreaInsets() (ScreenHeader, BottomSheet, etc.).
// Une frame 320×640 avec des insets nuls est suffisante pour les tests
// unitaires (on ne teste pas les marges du notch).
export const SAFE_AREA_METRICS = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

// ─── mockRouter ─────────────────────────────────────────────────────────────
// Référence aux spies du mock expo-router global (définis dans jest.setup.ts).
// Ces jest.fn() sont remis à zéro automatiquement en beforeEach.
// Importer ce symbole pour asserter les appels de navigation sans avoir à
// déclarer un mock local dans chaque fichier de test.
export const mockRouter = (globalThis as Record<string, unknown>).__mockRouter as {
  push: jest.Mock;
  replace: jest.Mock;
  back: jest.Mock;
  canGoBack: jest.Mock;
};

// ─── createTestQueryClient ───────────────────────────────────────────────────
// QueryClient sans retry pour que les erreurs se propagent immédiatement
// dans les tests (pas d'attente de 3 retries réseau).
function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

// ─── renderWithProviders ─────────────────────────────────────────────────────
// Helper de rendu central : enveloppe le composant dans les providers
// nécessaires à la quasi-totalité des écrans et composants :
//   - SafeAreaProvider (useSafeAreaInsets)
//   - QueryClientProvider (React Query — instance fraîche par rendu)
//   - ToastProvider (optionnel, activé par défaut)
//
// Retourne le résultat de render() + queryClient pour les assertions directes.
export function renderWithProviders(
  ui: ReactElement,
  options: {
    /** Inclure le ToastProvider (défaut : true). Passer false pour les
     *  composants qui mockent eux-mêmes @/components/Toast. */
    toast?: boolean;
  } = {},
) {
  const { toast = true } = options;
  const queryClient = createTestQueryClient();

  function Wrapper({ children }: { children: ReactNode }) {
    const content = toast ? <ToastProvider>{children}</ToastProvider> : children;
    return (
      <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>
        <QueryClientProvider client={queryClient}>{content}</QueryClientProvider>
      </SafeAreaProvider>
    );
  }

  return { ...render(ui, { wrapper: Wrapper }), queryClient };
}

// ─── wrapWithProviders ───────────────────────────────────────────────────────
// Variante qui retourne directement le composant wrapper — utile pour les
// hooks testés avec renderHook({ wrapper }).
export function wrapWithProviders(options: { toast?: boolean } = {}) {
  const { toast = true } = options;
  const queryClient = createTestQueryClient();

  function Wrapper({ children }: { children: ReactNode }) {
    const content = toast ? <ToastProvider>{children}</ToastProvider> : children;
    return (
      <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>
        <QueryClientProvider client={queryClient}>{content}</QueryClientProvider>
      </SafeAreaProvider>
    );
  }

  return { Wrapper, queryClient };
}

// ─── Re-exports pratiques ────────────────────────────────────────────────────
// Ré-exporter render/screen de RNTL pour éviter des imports multiples dans
// les fichiers qui utilisent renderWithProviders.
export { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
export { SafeAreaProvider } from "react-native-safe-area-context";
export { ToastProvider } from "@/components/Toast";
