import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import ProfileScreen from "@/../app/(app)/(tabs)/profile";
import { useAuthStore } from "@/auth/store";
import { ToastProvider } from "@/components/Toast";
import { SAFE_AREA_METRICS } from "./test-utils";

const mockRefetch = jest.fn();
const mockUseMe = jest.fn();

const noopMutation = () => ({ mutate: jest.fn(), isPending: false });

jest.mock("@/api/queries", () => ({
  api: {
    useMe: () => mockUseMe(),
    useDeleteAccount: () => ({ mutate: jest.fn(), isPending: false }),
    // Hooks consommés par <SecuritySection /> (rendu dès qu'un user est chargé).
    // `useLogin` est utilisé par <ChangePasswordModal /> pour la réauth post-changement.
    useLogin: noopMutation,
    useChangePassword: noopMutation,
    useTotpSetup: noopMutation,
    useTotpConfirm: noopMutation,
    useTotpDisable: noopMutation,
    useRegenerateRecoveryCodes: noopMutation,
  },
}));

// expo-router, expo-web-browser, expo-constants : mocks globaux de jest.setup.ts
// (push/replace/openBrowserAsync non assertés ici).

function wrapper({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>
      <ToastProvider>{children}</ToastProvider>
    </SafeAreaProvider>
  );
}

describe("ProfileScreen — error state", () => {
  beforeEach(() => {
    mockRefetch.mockClear();
    mockUseMe.mockReset();
    // Authentifié : on bypass la card "non connecté" pour atteindre la
    // branche isError.
    useAuthStore.setState({ status: "authenticated", user: null, sessionExpired: false });
  });

  it("affiche l'EmptyState d'erreur avec bouton Réessayer quand useMe échoue", () => {
    mockUseMe.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: mockRefetch,
    });

    render(<ProfileScreen />, { wrapper });

    expect(screen.getByText("Impossible de charger le profil")).toBeOnTheScreen();
    expect(screen.getByText("Réessayer")).toBeOnTheScreen();
  });

  it("tap sur Réessayer appelle refetch", () => {
    mockUseMe.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: mockRefetch,
    });

    render(<ProfileScreen />, { wrapper });

    fireEvent.press(screen.getByText("Réessayer"));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it("n'affiche PAS l'erreur en loading", () => {
    mockUseMe.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      refetch: mockRefetch,
    });

    render(<ProfileScreen />, { wrapper });

    expect(screen.queryByText("Impossible de charger le profil")).toBeNull();
  });

  it("affiche la carte user normale quand data est présente", () => {
    mockUseMe.mockReturnValue({
      data: {
        id: 1,
        username: "alice",
        email: "alice@example.com",
        is_staff: false,
      },
      isLoading: false,
      isError: false,
      refetch: mockRefetch,
    });

    render(<ProfileScreen />, { wrapper });

    expect(screen.getByText("alice")).toBeOnTheScreen();
    expect(screen.queryByText("Impossible de charger le profil")).toBeNull();
  });
});
