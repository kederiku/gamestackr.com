/**
 * Tests de l'écran d'inscription mobile — consentement obligatoire, mismatch
 * de mot de passe, succès → retour login (double opt-in, pas d'auto-login),
 * Redirect si déjà connecté (deep link gamestackr://register), et erreur
 * backend inline persistante (parité web).
 */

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

describe("RegisterScreen", () => {
  beforeEach(() => {
    mockMutate.mockClear();
    // mockRouter.replace est remis à zéro automatiquement par jest.setup.ts
    mockShow.mockClear();
    mockAuthStatus.value = "unauthenticated";
  });

  it("déjà connecté → Redirect immédiat (deep link gamestackr://register)", () => {
    mockAuthStatus.value = "authenticated";
    render(<RegisterScreen />, { wrapper });

    expect(screen.getByTestId("redirect-/(app)/(tabs)")).toBeTruthy();
    // Le formulaire n'est pas rendu du tout.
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
    // Double opt-in : on envoie l'utilisateur saisir le code reçu, avec son
    // e-mail en paramètre de navigation (pas en SecureStore).
    expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: "/verify-email",
      params: { email: "new@example.com" },
    });
  });

  it("erreur backend → message inline persistant + toast, sans navigation", () => {
    // register.tsx : onError pose une erreur inline générique (anti-énumération
    // d'e-mails : on ne surface pas l'erreur backend brute) en plus du toast.
    mockMutate.mockImplementation((_payload, opts) => opts?.onError?.());
    render(<RegisterScreen />, { wrapper });
    fillValidForm();
    fireEvent.press(screen.getByTestId("register-accept-terms"));
    fireEvent.press(screen.getByTestId("register-submit"));

    // Erreur inline visible dans le form (entre consentement et bouton).
    expect(screen.getByTestId("register-error")).toHaveTextContent(
      "La création du compte a échoué. Vérifie tes informations.",
    );
    // Toast éphémère en complément.
    expect(mockShow).toHaveBeenCalledWith("La création du compte a échoué", "error");
    // Aucune navigation.
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it("erreur inline → effacée dès que l'utilisateur modifie un champ", () => {
    mockMutate.mockImplementation((_payload, opts) => opts?.onError?.());
    render(<RegisterScreen />, { wrapper });
    fillValidForm();
    fireEvent.press(screen.getByTestId("register-accept-terms"));
    fireEvent.press(screen.getByTestId("register-submit"));
    expect(screen.getByTestId("register-error")).toBeTruthy();

    fireEvent.changeText(screen.getByTestId("register-email"), "autre@example.com");
    expect(screen.queryByTestId("register-error")).toBeNull();
  });
});
