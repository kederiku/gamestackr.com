/**
 * Tests de l'écran 404 apps/mobile/app/+not-found.tsx (catch-all Expo Router).
 *
 * Cas couverts :
 *  1. Rendu du titre + description « Page introuvable »
 *  2. CTA « Retour à l'accueil » → router.replace("/(app)/(tabs)")
 *     (replace et non push : la 404 ne doit pas rester dans l'historique)
 *
 * On stub LinearGradient (GradientButton) et useColors (EmptyState). Le mock
 * expo-router global (jest.setup.ts) expose mockRouter.replace.
 */

import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { mockRouter, SAFE_AREA_METRICS } from "./test-utils";

// ─── Mocks de dépendances UI lourdes ─────────────────────────────────────────

jest.mock("expo-linear-gradient", () => ({
  LinearGradient: ({ children }: { children?: ReactNode }) => children ?? null,
}));

jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({ textMuted: "#999999" }),
}));

// Import de l'écran APRÈS les mocks (Jest hoist jest.mock() avant les imports).
import NotFoundScreen from "@/../app/+not-found";

function renderScreen() {
  function Wrapper({ children }: { children: ReactNode }) {
    return <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>{children}</SafeAreaProvider>;
  }
  return render(<NotFoundScreen />, { wrapper: Wrapper });
}

describe("NotFoundScreen", () => {
  it("affiche le titre et la description de la 404", () => {
    renderScreen();

    expect(screen.getByText("Page introuvable")).toBeTruthy();
    expect(screen.getByText("Cette page n'existe pas ou a été déplacée.")).toBeTruthy();
  });

  it("'Retour à l'accueil' redirige vers /(app)/(tabs) en replace", () => {
    renderScreen();

    fireEvent.press(screen.getByRole("button", { name: "Retour à l'accueil" }));

    expect(mockRouter.replace).toHaveBeenCalledWith("/(app)/(tabs)");
    expect(mockRouter.push).not.toHaveBeenCalled();
  });
});
