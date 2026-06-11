/**
 * Tests de l'écran d'inscription mobile — consentement obligatoire, mismatch
 * de mot de passe, et succès → retour login (double opt-in, pas d'auto-login).
 */

import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import RegisterScreen from "@/../app/register";

const mockMutate = jest.fn();
const mockReplace = jest.fn();
const mockShow = jest.fn();

jest.mock("@/api/queries", () => ({
  api: {
    useRegister: () => ({ mutate: mockMutate, isPending: false }),
  },
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
}));

jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));

jest.mock("@/components/Toast", () => ({
  useToast: () => ({ show: mockShow }),
}));

const SAFE_AREA = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function wrapper({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={SAFE_AREA}>{children}</SafeAreaProvider>;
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
    mockReplace.mockClear();
    mockShow.mockClear();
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
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: "/verify-email",
      params: { email: "new@example.com" },
    });
  });
});
