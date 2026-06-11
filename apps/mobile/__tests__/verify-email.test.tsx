/**
 * Tests de la vérification de compte par code — saisie + confirmation
 * (`useVerifyEmail`), renvoi du code (`useRequestEmailCode`, message neutre),
 * et erreur de code invalide.
 */

import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import VerifyEmailScreen from "@/../app/verify-email";

const mockVerifyMutate = jest.fn();
const mockRequestMutate = jest.fn();
const mockReplace = jest.fn();
const mockShow = jest.fn();

jest.mock("@/api/queries", () => ({
  api: {
    useVerifyEmail: () => ({ mutate: mockVerifyMutate, isPending: false }),
    useRequestEmailCode: () => ({ mutate: mockRequestMutate, isPending: false }),
  },
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  useLocalSearchParams: () => ({ email: "newuser@example.com" }),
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

describe("VerifyEmailScreen", () => {
  beforeEach(() => {
    mockVerifyMutate.mockReset();
    mockRequestMutate.mockReset();
    mockReplace.mockClear();
    mockShow.mockClear();
  });

  it("vérifie le compte avec l'e-mail du param + le code puis renvoie au login", () => {
    mockVerifyMutate.mockImplementation((_input, opts) => opts?.onSuccess?.());
    render(<VerifyEmailScreen />, { wrapper });

    fireEvent.changeText(screen.getByTestId("verify-code"), "112233");
    fireEvent.press(screen.getByTestId("verify-submit"));

    expect(mockVerifyMutate).toHaveBeenCalledWith(
      { email: "newuser@example.com", code: "112233" },
      expect.any(Object),
    );
    expect(mockReplace).toHaveBeenCalledWith("/login");
  });

  it("renvoie un code avec un message anti-énumération neutre", () => {
    mockRequestMutate.mockImplementation((_input, opts) => opts?.onSuccess?.());
    render(<VerifyEmailScreen />, { wrapper });

    fireEvent.press(screen.getByTestId("verify-resend"));

    expect(mockRequestMutate).toHaveBeenCalledWith(
      { email: "newuser@example.com" },
      expect.any(Object),
    );
    expect(mockShow).toHaveBeenCalledWith(expect.stringMatching(/si un compte existe/i), "info");
  });

  it("affiche une erreur si le code est invalide", () => {
    mockVerifyMutate.mockImplementation((_input, opts) => opts?.onError?.({ status: 400 }));
    render(<VerifyEmailScreen />, { wrapper });

    fireEvent.changeText(screen.getByTestId("verify-code"), "000000");
    fireEvent.press(screen.getByTestId("verify-submit"));

    expect(screen.getByText(/invalide ou expiré/i)).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
