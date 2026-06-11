/**
 * Tests de l'écran mot de passe oublié — deux étapes (e-mail puis code +
 * nouveau mdp), message anti-énumération neutre, et erreur backend
 * (`{ new_password: [...] }`) remontée.
 */

import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import ForgotPasswordScreen from "@/../app/forgot-password";

const mockRequestMutate = jest.fn();
const mockConfirmMutate = jest.fn();
const mockReplace = jest.fn();
const mockShow = jest.fn();

jest.mock("@/api/queries", () => ({
  api: {
    useRequestPasswordReset: () => ({ mutate: mockRequestMutate, isPending: false }),
    useConfirmPasswordReset: () => ({ mutate: mockConfirmMutate, isPending: false }),
  },
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
}));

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

describe("ForgotPasswordScreen", () => {
  beforeEach(() => {
    mockRequestMutate.mockReset();
    mockConfirmMutate.mockReset();
    mockReplace.mockClear();
    mockShow.mockClear();
  });

  it("demande le code puis passe à l'étape de confirmation (message neutre)", () => {
    mockRequestMutate.mockImplementation((_input, opts) => opts?.onSuccess?.());
    render(<ForgotPasswordScreen />, { wrapper });

    fireEvent.changeText(screen.getByTestId("forgot-email"), "alice@example.com");
    fireEvent.press(screen.getByTestId("forgot-request-submit"));

    expect(mockRequestMutate).toHaveBeenCalledWith(
      { email: "alice@example.com" },
      expect.any(Object),
    );
    // Message anti-énumération neutre.
    expect(mockShow).toHaveBeenCalledWith(expect.stringMatching(/si un compte existe/i), "info");
    // L'étape 2 (code) est désormais visible.
    expect(screen.getByTestId("forgot-code")).toBeTruthy();
  });

  it("confirme avec le code + nouveau mot de passe puis renvoie au login", () => {
    mockRequestMutate.mockImplementation((_input, opts) => opts?.onSuccess?.());
    mockConfirmMutate.mockImplementation((_input, opts) => opts?.onSuccess?.());
    render(<ForgotPasswordScreen />, { wrapper });

    fireEvent.changeText(screen.getByTestId("forgot-email"), "alice@example.com");
    fireEvent.press(screen.getByTestId("forgot-request-submit"));

    fireEvent.changeText(screen.getByTestId("forgot-code"), "654321");
    fireEvent.changeText(screen.getByTestId("forgot-new-password"), "N3wStr0ngPass!");
    fireEvent.press(screen.getByTestId("forgot-confirm-submit"));

    expect(mockConfirmMutate).toHaveBeenCalledWith(
      { email: "alice@example.com", code: "654321", new_password: "N3wStr0ngPass!" },
      expect.any(Object),
    );
    expect(mockReplace).toHaveBeenCalledWith("/login");
  });

  it("remonte l'erreur de mot de passe trop faible du backend", () => {
    mockRequestMutate.mockImplementation((_input, opts) => opts?.onSuccess?.());
    mockConfirmMutate.mockImplementation((_input, opts) =>
      opts?.onError?.({ body: { new_password: ["Ce mot de passe est trop courant."] } }),
    );
    render(<ForgotPasswordScreen />, { wrapper });

    fireEvent.changeText(screen.getByTestId("forgot-email"), "alice@example.com");
    fireEvent.press(screen.getByTestId("forgot-request-submit"));
    fireEvent.changeText(screen.getByTestId("forgot-code"), "654321");
    fireEvent.changeText(screen.getByTestId("forgot-new-password"), "azerty");
    fireEvent.press(screen.getByTestId("forgot-confirm-submit"));

    expect(screen.getByText(/trop courant/i)).toBeTruthy();
  });
});
