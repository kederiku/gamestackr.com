/**
 * Tests RGPD de l'écran Profil mobile — liens légaux (browser in-app) +
 * suppression de compte (confirmation par mot de passe, art. 17) +
 * logout (Alert.alert avec bouton destructif).
 *
 * Cas couverts :
 * - Ouverture des liens légaux (expo-web-browser)
 * - Entrée « Paramètres du compte » → push /settings (rectification + export)
 * - Confirmation de suppression (mot de passe requis avant mutation)
 * - onSuccess deleteAccount → toast + router.replace('/login')
 * - onError deleteAccount → toast "Échec de la suppression", pas de navigation
 * - onError deleteAccount avec detail serveur → message précis (apiErrorMessage)
 * - Bouton confirm disabled quand le mot de passe est vide
 * - Logout : Alert.alert → pression du bouton destructif → logout() + toast
 */

import { LEGAL_URLS } from "@gamestackr/constants";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as WebBrowser from "expo-web-browser";
import type { ReactNode } from "react";
import { Alert } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import ProfileScreen from "@/../app/(app)/(tabs)/profile";
import { ApiError } from "@/api/client";
import { useAuthStore } from "@/auth/store";
import { ToastProvider } from "@/components/Toast";
import { mockRouter, SAFE_AREA_METRICS } from "./test-utils";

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

// expo-router, expo-constants : mocks globaux de jest.setup.ts (non assertés ici).

// expo-web-browser : mock local nécessaire pour espionner openBrowserAsync.
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));

function wrapper({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>
      <ToastProvider>{children}</ToastProvider>
    </SafeAreaProvider>
  );
}

/** Ouvre le formulaire de confirmation de suppression de compte. */
function openDeleteConfirm() {
  fireEvent.press(screen.getByTestId("delete-account-button"));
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

  it("pousse l'écran /settings depuis l'entrée « Paramètres du compte »", () => {
    render(<ProfileScreen />, { wrapper });
    fireEvent.press(screen.getByTestId("profile-account-settings"));
    expect(mockRouter.push).toHaveBeenCalledWith("/settings");
  });

  it("masque l'entrée « Paramètres du compte » pour l'anonyme", () => {
    useAuthStore.setState({ status: "unauthenticated", user: null, sessionExpired: false });
    render(<ProfileScreen />, { wrapper });
    expect(screen.queryByTestId("profile-account-settings")).toBeNull();
  });

  it("demande le mot de passe avant de supprimer le compte", () => {
    render(<ProfileScreen />, { wrapper });
    // 1er tap : ouvre la confirmation inline (pas de mutation encore).
    openDeleteConfirm();
    expect(mockDeleteMutate).not.toHaveBeenCalled();

    // Saisie du mot de passe puis confirmation → mutation déclenchée.
    fireEvent.changeText(screen.getByTestId("delete-password"), "pw");
    fireEvent.press(screen.getByTestId("delete-account-confirm"));
    expect(mockDeleteMutate).toHaveBeenCalledWith({ password: "pw" }, expect.any(Object));
  });

  it("bouton confirm désactivé tant que le mot de passe est vide", () => {
    // profile.tsx l.347 : disabled={deletePassword.length === 0 || deleteAccount.isPending}
    render(<ProfileScreen />, { wrapper });
    openDeleteConfirm();

    const confirmBtn = screen.getByTestId("delete-account-confirm");
    // Champ vide → bouton disabled.
    expect(confirmBtn).toBeDisabled();

    // Après saisie d'un caractère → bouton activé.
    fireEvent.changeText(screen.getByTestId("delete-password"), "x");
    expect(confirmBtn).not.toBeDisabled();
  });

  it("suppression réussie → toast 'Compte supprimé' + navigation vers /login", async () => {
    // profile.tsx l.90-96 : onSuccess affiche le toast et remplace la route.
    mockDeleteMutate.mockImplementation((_input, opts) => opts?.onSuccess?.());
    render(<ProfileScreen />, { wrapper });
    openDeleteConfirm();

    fireEvent.changeText(screen.getByTestId("delete-password"), "motdepasse");
    fireEvent.press(screen.getByTestId("delete-account-confirm"));

    // Toast "Compte supprimé" rendu dans le DOM.
    await waitFor(() => expect(screen.getByText("Compte supprimé")).toBeTruthy());
    // Navigation vers l'écran login.
    expect(mockRouter.replace).toHaveBeenCalledWith("/login");
  });

  it("erreur de suppression → toast 'Échec de la suppression', pas de navigation", async () => {
    // profile.tsx l.97-100 : onError affiche le toast d'erreur sans naviguer.
    mockDeleteMutate.mockImplementation((_input, opts) => opts?.onError?.());
    render(<ProfileScreen />, { wrapper });
    openDeleteConfirm();

    fireEvent.changeText(screen.getByTestId("delete-password"), "motdepasse");
    fireEvent.press(screen.getByTestId("delete-account-confirm"));

    await waitFor(() => expect(screen.getByText("Échec de la suppression")).toBeTruthy());
    // Pas de navigation en cas d'erreur.
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it("mot de passe incorrect → message serveur précis dans le toast (apiErrorMessage)", async () => {
    // Le backend renvoie 400 `{ detail: "Mot de passe incorrect." }` :
    // apiErrorMessage extrait le detail au lieu du fallback générique.
    mockDeleteMutate.mockImplementation((_input, opts) =>
      opts?.onError?.(
        new ApiError("Requête échouée: 400", 400, {
          detail: "Mot de passe incorrect.",
        }),
      ),
    );
    render(<ProfileScreen />, { wrapper });
    openDeleteConfirm();

    fireEvent.changeText(screen.getByTestId("delete-password"), "mauvais");
    fireEvent.press(screen.getByTestId("delete-account-confirm"));

    await waitFor(() => expect(screen.getByText("Mot de passe incorrect.")).toBeTruthy());
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it("logout : pression du bouton destructif → logout() + toast 'Déconnecté'", async () => {
    // profile.tsx l.70-82 : Alert.alert avec un bouton destructif "Se déconnecter".
    // On espionne Alert.alert pour capturer les boutons, puis on simule le press
    // du bouton destructif (index 1 du tableau buttons).
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation((_title, _message, buttons) => {
      // Simule immédiatement la pression du bouton destructif.
      const destructive = buttons?.find((b) => b.style === "destructive");
      destructive?.onPress?.();
    });

    render(<ProfileScreen />, { wrapper });
    fireEvent.press(screen.getByTestId("logout-button"));

    // Alert.alert a bien été appelé.
    expect(alertSpy).toHaveBeenCalledWith(
      "Se déconnecter",
      "Voulez-vous vraiment vous déconnecter ?",
      expect.any(Array),
    );

    // Toast "Déconnecté" rendu.
    await waitFor(() => expect(screen.getByText("Déconnecté")).toBeTruthy());

    alertSpy.mockRestore();
  });
});
