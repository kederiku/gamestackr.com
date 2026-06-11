/**
 * Tests du composant RootErrorBoundary
 * (apps/mobile/src/components/RootErrorBoundary.tsx).
 *
 * Couvre :
 *   (1) Rendu du fallback "Quelque chose s'est mal passé" quand un enfant throw.
 *   (2) "Réessayer" → queryClient.clear() appelé + error resetté → les children
 *       re-rendus (l'enfant ne throw plus au 2e render).
 *   (3) "Recharger l'application" → Updates.reloadAsync appelé.
 *   (4) Si reloadAsync rejette → fallback sur handleRetry
 *       (queryClient.clear() appelé quand même).
 *
 * console.error est silencié pendant les tests (React loggue l'erreur attrapée
 * par le boundary, ce qui pollue la sortie de la suite).
 */

import { QueryClient } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Text } from "react-native";
import { RootErrorBoundary } from "@/components/RootErrorBoundary";

// ─── Stubs ───────────────────────────────────────────────────────────────────

// expo-updates : mock espionnable — reloadAsync résout par défaut.
const mockReloadAsync = jest.fn().mockResolvedValue(undefined);
jest.mock("expo-updates", () => ({
  reloadAsync: (...args: unknown[]) => mockReloadAsync(...args),
}));

// SafeAreaView de react-native-safe-area-context : utilisé par le fallback.
// Le mock expo-router (jest.setup.ts) n'inclut pas ce provider — on le mock
// en View simple pour éviter le besoin d'un SafeAreaProvider.
jest.mock("react-native-safe-area-context", () => {
  // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
  const { View } = require("react-native") as any;
  return {
    SafeAreaView: View,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Composant enfant qui peut lever une erreur ou rendre un Text normal. */
function MayThrow({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) throw new Error("Erreur test");
  return <Text>Contenu OK</Text>;
}

/** Supprime les logs d'erreur React pendant un bloc de test. */
function silenceConsoleError() {
  const originalError = console.error;
  beforeEach(() => {
    console.error = jest.fn();
  });
  afterEach(() => {
    console.error = originalError;
  });
}

describe("RootErrorBoundary", () => {
  silenceConsoleError();

  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    mockReloadAsync.mockReset();
    mockReloadAsync.mockResolvedValue(undefined);
  });

  // ─── (1) Affichage du fallback ─────────────────────────────────────────────

  it("affiche le fallback quand un enfant throw", () => {
    render(
      <RootErrorBoundary queryClient={queryClient}>
        <MayThrow shouldThrow />
      </RootErrorBoundary>,
    );
    expect(screen.getByText("Quelque chose s'est mal passé")).toBeTruthy();
    expect(screen.queryByText("Contenu OK")).toBeNull();
  });

  // ─── (2) Bouton "Réessayer" ────────────────────────────────────────────────

  it("Réessayer → queryClient.clear() appelé et les children re-rendus", async () => {
    const clearSpy = jest.spyOn(queryClient, "clear");

    // Premier rendu : l'enfant throw → fallback affiché.
    // On utilise un composant pilotable pour pouvoir "guérir" l'enfant.
    let shouldThrow = true;
    const { rerender } = render(
      <RootErrorBoundary queryClient={queryClient}>
        <MayThrow shouldThrow={shouldThrow} />
      </RootErrorBoundary>,
    );

    expect(screen.getByText("Quelque chose s'est mal passé")).toBeTruthy();

    // L'enfant ne throwera plus au prochain render.
    shouldThrow = false;

    // Presser "Réessayer" déclenche setState({error:null}) → boundary re-render
    // → children re-montés avec la nouvelle valeur du parent.
    // On must rerender pour que React utilise le nouveau prop shouldThrow=false.
    rerender(
      <RootErrorBoundary queryClient={queryClient}>
        <MayThrow shouldThrow={shouldThrow} />
      </RootErrorBoundary>,
    );

    fireEvent.press(screen.getByLabelText("Réessayer"));

    await waitFor(() => {
      expect(screen.getByText("Contenu OK")).toBeTruthy();
    });

    expect(clearSpy).toHaveBeenCalledTimes(1);
  });

  // ─── (3) Bouton "Recharger l'application" ─────────────────────────────────

  it("Recharger → Updates.reloadAsync appelé", async () => {
    render(
      <RootErrorBoundary queryClient={queryClient}>
        <MayThrow shouldThrow />
      </RootErrorBoundary>,
    );

    fireEvent.press(screen.getByLabelText("Recharger l'application"));

    await waitFor(() => {
      expect(mockReloadAsync).toHaveBeenCalledTimes(1);
    });
  });

  // ─── (4) reloadAsync rejette → fallback sur handleRetry ───────────────────

  it("si reloadAsync rejette → handleRetry appelé (queryClient.clear() quand même)", async () => {
    mockReloadAsync.mockRejectedValue(new Error("Updates non disponible"));
    const clearSpy = jest.spyOn(queryClient, "clear");

    let shouldThrow = true;
    const { rerender } = render(
      <RootErrorBoundary queryClient={queryClient}>
        <MayThrow shouldThrow={shouldThrow} />
      </RootErrorBoundary>,
    );

    // L'enfant ne throwera plus au retry.
    shouldThrow = false;
    rerender(
      <RootErrorBoundary queryClient={queryClient}>
        <MayThrow shouldThrow={shouldThrow} />
      </RootErrorBoundary>,
    );

    fireEvent.press(screen.getByLabelText("Recharger l'application"));

    // reloadAsync échoue → le catch appelle handleRetry → clear + setState.
    await waitFor(() => {
      expect(clearSpy).toHaveBeenCalledTimes(1);
    });

    // Le boundary doit avoir resetté l'erreur → contenu re-rendu.
    await waitFor(() => {
      expect(screen.getByText("Contenu OK")).toBeTruthy();
    });
  });
});
