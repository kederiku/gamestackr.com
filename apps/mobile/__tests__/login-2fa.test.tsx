/**
 * Tests du login mobile en deux temps (2FA).
 *
 * Login direct (`authenticated`) → navigation. Login `2fa_required` → bascule
 * sur l'écran de saisie du code (le pendingToken reste en mémoire, jamais en
 * SecureStore) → `completeTwoFactorLogin` (code TOTP ou code de récupération).
 *
 * Cas couverts :
 * - Repli RGPD comptes legacy (acceptTerms appelé avec terms + privacy)
 * - Erreur credentials (message inline + toast, reset à la modification)
 * - Erreur code 2FA invalide (message inline, pas de navigation)
 * - Garde double-submit (isPending=true → mutate non rappelé)
 */

import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import LoginScreen from "@/../app/login";
import { SAFE_AREA_METRICS } from "./test-utils";

const mockLoginMutate = jest.fn();
const mockCompleteMutate = jest.fn();
const mockAcceptTermsMutate = jest.fn();
const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockShow = jest.fn();

// isPending piloté par test pour la garde double-submit.
let mockLoginIsPending = false;
let mockCompleteIsPending = false;

jest.mock("@/api/queries", () => ({
  api: {
    useLogin: () => ({ mutate: mockLoginMutate, isPending: mockLoginIsPending }),
    useCompleteTwoFactorLogin: () => ({
      mutate: mockCompleteMutate,
      isPending: mockCompleteIsPending,
    }),
    useAcceptTerms: () => ({ mutate: mockAcceptTermsMutate }),
  },
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
  useLocalSearchParams: () => ({}),
}));

jest.mock("@/components/Toast", () => ({
  useToast: () => ({ show: mockShow }),
}));

function wrapper({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>{children}</SafeAreaProvider>;
}

function submitCredentials() {
  fireEvent.changeText(screen.getByTestId("login-username"), "alice");
  fireEvent.changeText(screen.getByTestId("login-password"), "hunter2hunter2");
  fireEvent.press(screen.getByTestId("login-submit"));
}

describe("LoginScreen — 2FA", () => {
  beforeEach(() => {
    mockLoginMutate.mockReset();
    mockCompleteMutate.mockReset();
    mockAcceptTermsMutate.mockReset();
    mockReplace.mockClear();
    mockPush.mockClear();
    mockShow.mockClear();
    mockLoginIsPending = false;
    mockCompleteIsPending = false;
  });

  it("login direct (authenticated) → navigue vers la home", () => {
    mockLoginMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ status: "authenticated", user: { id: 1 } }),
    );
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    expect(mockReplace).toHaveBeenCalledWith("/(app)/(tabs)");
    // Le champ code 2FA n'est pas affiché.
    expect(screen.queryByTestId("twofa-code")).toBeNull();
  });

  it("login direct (authenticated) → acceptTerms appelé pour terms ET privacy (repli RGPD)", () => {
    // login.tsx l.56-62 : onAuthenticated appelle acceptTerms.mutate deux fois,
    // fire-and-forget (idempotent côté serveur, comptes legacy sans consentement
    // explicite).
    mockLoginMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ status: "authenticated", user: { id: 1 } }),
    );
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    expect(mockAcceptTermsMutate).toHaveBeenCalledWith({ document_type: "terms" });
    expect(mockAcceptTermsMutate).toHaveBeenCalledWith({ document_type: "privacy" });
    expect(mockAcceptTermsMutate).toHaveBeenCalledTimes(2);
  });

  it("2fa_required → bascule sur l'écran code sans poser de session", () => {
    mockLoginMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ status: "2fa_required", pendingToken: "pending-xyz" }),
    );
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    // On reste sur l'écran login : navigation NON déclenchée, étape code visible.
    expect(mockReplace).not.toHaveBeenCalled();
    expect(screen.getByTestId("twofa-code")).toBeTruthy();
  });

  it("complète la 2FA avec le code TOTP en passant le pendingToken", () => {
    mockLoginMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ status: "2fa_required", pendingToken: "pending-xyz" }),
    );
    mockCompleteMutate.mockImplementation((_input, opts) => opts?.onSuccess?.());
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    fireEvent.changeText(screen.getByTestId("twofa-code"), "123456");
    fireEvent.press(screen.getByTestId("twofa-submit"));

    expect(mockCompleteMutate).toHaveBeenCalledWith(
      { pendingToken: "pending-xyz", code: "123456" },
      expect.any(Object),
    );
    expect(mockReplace).toHaveBeenCalledWith("/(app)/(tabs)");
  });

  it("complétion 2FA réussie → acceptTerms appelé pour terms ET privacy (repli RGPD)", () => {
    // Même repli RGPD que le login direct : onAuthenticated est commun aux deux
    // chemins (login.tsx l.56-62).
    mockLoginMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ status: "2fa_required", pendingToken: "pending-xyz" }),
    );
    mockCompleteMutate.mockImplementation((_input, opts) => opts?.onSuccess?.());
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    fireEvent.changeText(screen.getByTestId("twofa-code"), "123456");
    fireEvent.press(screen.getByTestId("twofa-submit"));

    expect(mockAcceptTermsMutate).toHaveBeenCalledWith({ document_type: "terms" });
    expect(mockAcceptTermsMutate).toHaveBeenCalledWith({ document_type: "privacy" });
    expect(mockAcceptTermsMutate).toHaveBeenCalledTimes(2);
  });

  it("permet de basculer sur un code de récupération", () => {
    mockLoginMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ status: "2fa_required", pendingToken: "pending-xyz" }),
    );
    mockCompleteMutate.mockImplementation((_input, opts) => opts?.onSuccess?.());
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    fireEvent.press(screen.getByTestId("twofa-toggle-mode"));
    fireEvent.changeText(screen.getByTestId("twofa-recovery"), "ABCD-EFGH");
    fireEvent.press(screen.getByTestId("twofa-submit"));

    expect(mockCompleteMutate).toHaveBeenCalledWith(
      { pendingToken: "pending-xyz", recoveryCode: "ABCD-EFGH" },
      expect.any(Object),
    );
  });

  it("ouvre l'écran mot de passe oublié", () => {
    render(<LoginScreen />, { wrapper });
    fireEvent.press(screen.getByTestId("login-to-forgot-password"));
    expect(mockPush).toHaveBeenCalledWith("/forgot-password");
  });

  // ── Chemins d'erreur ───────────────────────────────────────────────────────

  it("erreur credentials → affiche le message inline et un toast error", () => {
    // login.tsx l.81-87 : onError pose le message inline ET envoie un toast.
    mockLoginMutate.mockImplementation((_input, opts) => opts?.onError?.());
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    // Message inline visible dans le DOM.
    expect(screen.getByText("Identifiants incorrects")).toBeTruthy();
    // Toast déclenché avec la sévérité "error".
    expect(mockShow).toHaveBeenCalledWith("Identifiants incorrects", "error");
    // Aucune navigation.
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("erreur credentials → le message inline disparaît dès qu'on modifie un champ", () => {
    // login.tsx l.97-102 : onChangeCredential efface errorMessage.
    mockLoginMutate.mockImplementation((_input, opts) => opts?.onError?.());
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    // Message présent après l'erreur.
    expect(screen.getByText("Identifiants incorrects")).toBeTruthy();

    // Modification du champ username → message effacé.
    fireEvent.changeText(screen.getByTestId("login-username"), "alice2");
    expect(screen.queryByText("Identifiants incorrects")).toBeNull();
  });

  it("erreur code 2FA invalide → affiche le message inline sans naviguer", () => {
    // TwoFactorLoginForm.tsx l.41-48 : onError de complete.mutate.
    mockLoginMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ status: "2fa_required", pendingToken: "pending-xyz" }),
    );
    mockCompleteMutate.mockImplementation((_input, opts) => opts?.onError?.());
    render(<LoginScreen />, { wrapper });
    submitCredentials();

    fireEvent.changeText(screen.getByTestId("twofa-code"), "999999");
    fireEvent.press(screen.getByTestId("twofa-submit"));

    // Message d'erreur 2FA visible.
    expect(screen.getByText("Code invalide ou expiré.")).toBeTruthy();
    // Pas de navigation — l'utilisateur reste sur l'étape 2FA.
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("garde double-submit : login.isPending=true → mutate non rappelé", () => {
    // login.tsx l.67 : if (login.isPending) return — empêche deux mutations
    // concurrentes (onSubmitEditing + bouton déclenchés simultanément).
    mockLoginIsPending = true;
    render(<LoginScreen />, { wrapper });

    // On tente de soumettre le formulaire malgré isPending=true.
    fireEvent.changeText(screen.getByTestId("login-username"), "alice");
    fireEvent.changeText(screen.getByTestId("login-password"), "hunter2hunter2");
    fireEvent.press(screen.getByTestId("login-submit"));

    expect(mockLoginMutate).not.toHaveBeenCalled();
  });
});
