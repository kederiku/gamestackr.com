/**
 * Tests de l'écran d'onboarding apps/mobile/app/onboarding.tsx.
 *
 * Cas couverts :
 *  1. Bouton "Passer" → setOnboardingCompleted(true) + router.replace
 *  2. Bouton principal sur les slides intermédiaires → label "Suivant"
 *     (ne complète pas l'onboarding)
 *  3. Dernière slide → label "Commencer" → même flow que "Passer"
 *  4. onMomentumScrollEnd met à jour l'index (et donc le label du bouton)
 *
 * On stub les dépendances UI lourdes (LinearGradient, useColors,
 * useEffectiveColorScheme). Le mock expo-router global (jest.setup.ts)
 * expose mockRouter.replace.
 *
 * Détails techniques :
 * - useWindowDimensions retourne { width: 750 } dans l'env Jest/RN (valeur
 *   dictée par Dimensions.get("window") du mock react-native).
 * - onMomentumScrollEnd est récupéré directement depuis les props du FlatList
 *   (UNSAFE_getByType) et appelé dans act() — fireEvent n'arrive pas à remonter
 *   le handler depuis le RCTScrollView interne jusqu'à la prop sur FlatList
 *   dans cet environnement.
 * - FlatList.scrollToIndex lève une invariant violation en Jest (pas de layout
 *   engine). On l'entoure d'un try/catch dans le test concerné.
 * - L'état de l'onboarding est vérifié via usePreferencesStore.getState() plutôt
 *   que par espionnage de la méthode (Zustand peut recréer l'objet d'état).
 */

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { FlatList } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { usePreferencesStore } from "@/lib/preferences";
import { mockRouter, SAFE_AREA_METRICS } from "./test-utils";

// ─── Mocks de dépendances UI lourdes ─────────────────────────────────────────

jest.mock("expo-linear-gradient", () => ({
  LinearGradient: ({ children }: { children?: ReactNode }) => children ?? null,
}));

jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({ accentTo: "#7c3aed" }),
  useEffectiveColorScheme: () => "dark",
}));

// Import de l'écran APRÈS les mocks (Jest hoist jest.mock() avant les imports).
import OnboardingScreen from "@/../app/onboarding";

// L'écran a 3 slides : indices 0, 1, 2 (= SLIDES.length - 1 = dernier).
const LAST_SLIDE_INDEX = 2;

// Dimensions.get("window").width dans l'env Jest/RN = 750.
const MOCK_WIDTH = 750;

function renderScreen() {
  function Wrapper({ children }: { children: ReactNode }) {
    return <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>{children}</SafeAreaProvider>;
  }
  return render(<OnboardingScreen />, { wrapper: Wrapper });
}

/**
 * Simule le défilement jusqu'à la slide cible en appelant onMomentumScrollEnd
 * directement depuis les props du FlatList (dans act() pour flusher les updates).
 *
 * fireEvent ne remonte pas le handler depuis RCTScrollView jusqu'à FlatList dans
 * cet environnement — on appelle directement la prop.
 */
function scrollToSlide(slideIndex: number) {
  const lists = screen.UNSAFE_queryAllByType(FlatList);
  const handler = lists[0]?.props?.onMomentumScrollEnd;
  if (!handler) throw new Error("onMomentumScrollEnd introuvable sur FlatList");

  act(() => {
    handler({
      nativeEvent: {
        contentOffset: { x: slideIndex * MOCK_WIDTH, y: 0 },
        contentSize: { width: (LAST_SLIDE_INDEX + 1) * MOCK_WIDTH, height: 640 },
        layoutMeasurement: { width: MOCK_WIDTH, height: 640 },
      },
    });
  });
}

describe("OnboardingScreen", () => {
  beforeEach(() => {
    // Réinitialise les prefs avant chaque test.
    usePreferencesStore.setState({ onboardingCompleted: false, hydrated: true });
  });

  // ── 1. Bouton "Passer" ────────────────────────────────────────────────────

  it("'Passer' appelle setOnboardingCompleted(true) et redirige vers /(app)/(tabs)", async () => {
    renderScreen();

    fireEvent.press(screen.getByRole("button", { name: "Passer l'introduction" }));

    await waitFor(() => {
      expect(usePreferencesStore.getState().onboardingCompleted).toBe(true);
      expect(mockRouter.replace).toHaveBeenCalledWith("/(app)/(tabs)");
    });
  });

  // ── 2. Bouton principal — slides intermédiaires ───────────────────────────

  it("bouton principal affiche 'Suivant' sur la première slide (index 0)", () => {
    renderScreen();
    expect(screen.getByRole("button", { name: "Suivant" })).toBeTruthy();
  });

  it("tap 'Suivant' sur une slide intermédiaire ne complète PAS l'onboarding", () => {
    renderScreen();

    // scrollToIndex lève une invariant violation en Jest (pas de layout engine).
    // On attrape l'erreur : ce qu'on vérifie est l'absence de complétion, pas le scroll.
    try {
      fireEvent.press(screen.getByRole("button", { name: "Suivant" }));
    } catch {
      // invariant violation de FlatList.scrollToIndex attendue en env Jest.
    }

    expect(usePreferencesStore.getState().onboardingCompleted).toBe(false);
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  // ── 3. Dernière slide — label "Commencer" ────────────────────────────────

  it("onMomentumScrollEnd sur la dernière slide change le label en 'Commencer'", () => {
    renderScreen();

    scrollToSlide(LAST_SLIDE_INDEX);

    expect(screen.getByRole("button", { name: "Commencer" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Suivant" })).toBeNull();
  });

  it("'Commencer' (dernière slide) appelle setOnboardingCompleted(true) et redirige", async () => {
    renderScreen();

    scrollToSlide(LAST_SLIDE_INDEX);
    fireEvent.press(screen.getByRole("button", { name: "Commencer" }));

    await waitFor(() => {
      expect(usePreferencesStore.getState().onboardingCompleted).toBe(true);
      expect(mockRouter.replace).toHaveBeenCalledWith("/(app)/(tabs)");
    });
  });

  // ── 4. Index intermédiaire ────────────────────────────────────────────────

  it("onMomentumScrollEnd vers la slide 1 laisse le label 'Suivant' (pas encore la dernière)", () => {
    renderScreen();

    scrollToSlide(1);

    // Index 1 : pas la dernière slide → le label reste "Suivant".
    expect(screen.getByRole("button", { name: "Suivant" })).toBeTruthy();
  });
});
