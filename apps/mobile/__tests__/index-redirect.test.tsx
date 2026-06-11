/**
 * Tests de l'écran d'entrée apps/mobile/app/index.tsx.
 *
 * Cet écran est un simple garde de navigation au boot : il attend que les
 * deux stores soient hydratés puis redirige vers /onboarding ou /(app)/(tabs).
 * On pilote les stores via setState (pattern établi : onboarding-gate.test.tsx,
 * auth-storage.test.tsx). Le composant Redirect est le mock expo-router global
 * (jest.setup.ts) : il rend un <Text testID="redirect-<href>" />.
 */

import { render, screen } from "@testing-library/react-native";
import Index from "@/../app/index";
import { useAuthStore } from "@/auth/store";
import { usePreferencesStore } from "@/lib/preferences";

describe("Index — garde de navigation au boot", () => {
  beforeEach(() => {
    // Réinitialise les deux stores avant chaque test pour garantir l'isolation.
    useAuthStore.setState({ status: "loading", user: null, sessionExpired: false });
    usePreferencesStore.setState({ hydrated: false, onboardingCompleted: false });
  });

  it("authStatus='loading' → ActivityIndicator, pas de Redirect", () => {
    useAuthStore.setState({ status: "loading" });
    usePreferencesStore.setState({ hydrated: true, onboardingCompleted: true });

    render(<Index />);

    // ActivityIndicator est rendu (pas de composant Redirect).
    expect(screen.queryByTestId(/^redirect-/)).toBeNull();
  });

  it("prefsHydrated=false → ActivityIndicator même si authStatus est résolu", () => {
    useAuthStore.setState({ status: "unauthenticated" });
    usePreferencesStore.setState({ hydrated: false, onboardingCompleted: true });

    render(<Index />);

    expect(screen.queryByTestId(/^redirect-/)).toBeNull();
  });

  it("hydraté + onboardingCompleted=false → Redirect vers /onboarding", () => {
    useAuthStore.setState({ status: "unauthenticated" });
    usePreferencesStore.setState({ hydrated: true, onboardingCompleted: false });

    render(<Index />);

    expect(screen.getByTestId("redirect-/onboarding")).toBeTruthy();
    expect(screen.queryByTestId("redirect-/(app)/(tabs)")).toBeNull();
  });

  it("hydraté + onboardingCompleted=true → Redirect vers /(app)/(tabs)", () => {
    useAuthStore.setState({ status: "unauthenticated" });
    usePreferencesStore.setState({ hydrated: true, onboardingCompleted: true });

    render(<Index />);

    expect(screen.getByTestId("redirect-/(app)/(tabs)")).toBeTruthy();
    expect(screen.queryByTestId("redirect-/onboarding")).toBeNull();
  });

  it("authentifié + onboardingCompleted=true → Redirect vers /(app)/(tabs)", () => {
    useAuthStore.setState({ status: "authenticated" });
    usePreferencesStore.setState({ hydrated: true, onboardingCompleted: true });

    render(<Index />);

    expect(screen.getByTestId("redirect-/(app)/(tabs)")).toBeTruthy();
  });
});
