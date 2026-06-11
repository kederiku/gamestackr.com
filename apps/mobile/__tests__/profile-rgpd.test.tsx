/**
 * Tests RGPD de l'écran Profil mobile — liens légaux (browser in-app) +
 * suppression de compte (confirmation par mot de passe, art. 17).
 */

import { LEGAL_URLS } from "@gamestackr/constants";
import { fireEvent, render, screen } from "@testing-library/react-native";
import * as WebBrowser from "expo-web-browser";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import ProfileScreen from "@/../app/(app)/(tabs)/profile";
import { useAuthStore } from "@/auth/store";
import { ToastProvider } from "@/components/Toast";

const mockDeleteMutate = jest.fn();

const noopMutation = () => ({ mutate: jest.fn(), isPending: false });

jest.mock("@/api/queries", () => ({
  api: {
    useMe: () => ({
      data: {
        id: 1,
        username: "alice",
        email: "alice@example.com",
        is_staff: false,
        two_factor_enabled: false,
      },
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    }),
    useDeleteAccount: () => ({ mutate: mockDeleteMutate, isPending: false }),
    // Hooks consommés par <SecuritySection /> (rendu dès qu'on est connecté).
    // `useLogin` : réauth post-changement de mot de passe dans <ChangePasswordModal />.
    useLogin: noopMutation,
    useChangePassword: noopMutation,
    useTotpSetup: noopMutation,
    useTotpConfirm: noopMutation,
    useTotpDisable: noopMutation,
    useRegenerateRecoveryCodes: noopMutation,
  },
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { version: "0.0.0" } },
}));

jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));

const SAFE_AREA = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function wrapper({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider initialMetrics={SAFE_AREA}>
      <ToastProvider>{children}</ToastProvider>
    </SafeAreaProvider>
  );
}

describe("ProfileScreen — RGPD", () => {
  beforeEach(() => {
    mockDeleteMutate.mockClear();
    (WebBrowser.openBrowserAsync as jest.Mock).mockClear();
    useAuthStore.setState({ status: "authenticated", user: null, sessionExpired: false });
  });

  it("ouvre la politique de confidentialité dans le navigateur in-app", () => {
    render(<ProfileScreen />, { wrapper });
    fireEvent.press(screen.getByLabelText("Politique de confidentialité"));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(LEGAL_URLS.privacy);
  });

  it("demande le mot de passe avant de supprimer le compte", () => {
    render(<ProfileScreen />, { wrapper });
    // 1er tap : ouvre la confirmation inline (pas de mutation encore).
    fireEvent.press(screen.getByTestId("delete-account-button"));
    expect(mockDeleteMutate).not.toHaveBeenCalled();

    // Saisie du mot de passe puis confirmation → mutation déclenchée.
    fireEvent.changeText(screen.getByTestId("delete-password"), "pw");
    fireEvent.press(screen.getByTestId("delete-account-confirm"));
    expect(mockDeleteMutate).toHaveBeenCalledWith({ password: "pw" }, expect.any(Object));
  });
});
