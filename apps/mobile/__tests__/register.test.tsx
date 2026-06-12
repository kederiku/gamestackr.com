/**
 * Tests de l'écran d'inscription mobile — consentement obligatoire, mismatch
 * de mot de passe, succès → vérification par code (double opt-in), Redirect si
 * déjà connecté, et affichage des erreurs PAR CHAMP avec anti-énumération de
 * l'e-mail (parité web).
 */

import { ApiError } from "@gamestackr/api-client";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import RegisterScreen from "@/../app/register";
import { mockRouter, SAFE_AREA_METRICS } from "./test-utils";

const mockMutate = jest.fn();
const mockShow = jest.fn();

// Statut auth piloté par test (redirect déjà connecté).
const mockAuthStatus = { value: "unauthenticated" };

jest.mock("@/api/queries", () => ({
  api: {
    useRegister: () => ({ mutate: mockMutate, isPending: false }),
  },
}));

jest.mock("@/auth/store", () => ({
  // biome-ignore lint/suspicious/noExplicitAny: sélecteur Zustand stubbé
  useAuthStore: (selector: any) => selector({ status: mockAuthStatus.value }),
}));

// expo-router, expo-web-browser : mocks globaux de jest.setup.ts
// (mockRouter.replace est accessible depuis test-utils pour les assertions,
// Redirect rend un marqueur testable `redirect-<href>`).

jest.mock("@/components/Toast", () => ({
  useToast: () => ({ show: mockShow }),
}));

function wrapper({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>{children}</SafeAreaProvider>;
}

function fillValidForm() {
  fireEvent.changeText(screen.getByTestId("register-username"), "newuser");
  fireEvent.changeText(screen.getByTestId("register-email"), "new@example.com");
  fireEvent.changeText(screen.getByTestId("register-password"), "Str0ngPassw0rd!");
  fireEvent.changeText(screen.getByTestId("register-confirm"), "Str0ngPassw0rd!");
}

/** Soumet un formulaire valide en faisant échouer `mutate` via `onError(err)`. */
function submitWithError(err: unknown) {
  mockMutate.mockImplementation((_payload, opts) => opts?.onError?.(err));
  render(<RegisterScreen />, { wrapper });
  fillValidForm();
  fireEvent.press(screen.getByTestId("register-accept-terms"));
  fireEvent.press(screen.getByTestId("register-submit"));
}

describe("RegisterScreen", () => {
  beforeEach(() => {
    mockMutate.mockClear();
    mockShow.mockClear();
    mockAuthStatus.value = "unauthenticated";
  });

  it("déjà connecté → Redirect immédiat (deep link gamestackr://register)", () => {
    mockAuthStatus.value = "authenticated";
    render(<RegisterScreen />, { wrapper });
    expect(screen.getByTestId("redirect-/(app)/(tabs)")).toBeTruthy();
    expect(screen.queryByTestId("register-username")).toBeNull();
  });

  it("ne soumet pas tant que la case CGU/confidentialité n'est pas cochée", () => {
    render(<RegisterScreen />, { wrapper });
    fillValidForm();
    fireEvent.press(screen.getByTestId("register-submit"));
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it("affiche une erreur si les mots de passe ne correspondent pas", () => {
    render(<RegisterScreen />, { wrapper });
    fireEvent.changeText(screen.getByTestId("register-password"), "aaaaaaaa");
    fireEvent.changeText(screen.getByTestId("register-confirm"), "bbbbbbbb");
    expect(screen.getByText(/ne correspondent pas/i)).toBeTruthy();
  });

  it("crée le compte puis dirige vers la vérification par code (pas d'auto-login)", () => {
    mockMutate.mockImplementation((_payload, opts) => opts?.onSuccess?.());
    render(<RegisterScreen />, { wrapper });
    fillValidForm();
    fireEvent.press(screen.getByTestId("register-accept-terms"));
    fireEvent.press(screen.getByTestId("register-submit"));

    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({ username: "newuser", accept_terms: true }),
      expect.any(Object),
    );
    expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: "/verify-email",
      params: { email: "new@example.com" },
    });
  });

  it("affiche l'erreur username backend sous le champ (utile, non sensible)", () => {
    submitWithError(new ApiError("", 400, { username: ["Ce nom d'utilisateur est déjà pris."] }));
    expect(screen.getByTestId("register-username-error")).toHaveTextContent(/déjà pris/i);
    // Erreur par champ → pas de toast global, pas de navigation.
    expect(mockShow).not.toHaveBeenCalled();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it("affiche l'erreur de mot de passe (non_field_errors) sous le champ", () => {
    submitWithError(
      new ApiError("", 400, { non_field_errors: ["Ce mot de passe est trop courant."] }),
    );
    expect(screen.getByTestId("register-password-error")).toHaveTextContent(/trop courant/i);
    expect(mockShow).not.toHaveBeenCalled();
  });

  it("n'expose JAMAIS le message backend d'e-mail déjà utilisé (anti-énumération)", () => {
    submitWithError(new ApiError("", 400, { email: ["Un compte existe déjà avec cet e-mail."] }));
    expect(screen.getByTestId("register-email-error")).toHaveTextContent(
      /adresse e-mail invalide/i,
    );
    expect(screen.queryByText(/existe déjà|déjà utilis/i)).toBeNull();
    expect(mockShow).not.toHaveBeenCalled();
  });

  it("erreur globale (non ApiError) → toast + message inline, sans navigation", () => {
    submitWithError(new Error("network down"));
    expect(screen.getByTestId("register-error")).toHaveTextContent(
      "La création du compte a échoué. Vérifie tes informations.",
    );
    expect(mockShow).toHaveBeenCalledWith(
      "La création du compte a échoué. Vérifie tes informations.",
      "error",
    );
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it("erreur inline → effacée dès que l'utilisateur modifie un champ", () => {
    submitWithError(new ApiError("", 400, { username: ["Nom déjà pris."] }));
    expect(screen.getByTestId("register-username-error")).toBeTruthy();

    fireEvent.changeText(screen.getByTestId("register-email"), "autre@example.com");
    expect(screen.queryByTestId("register-username-error")).toBeNull();
  });
});
