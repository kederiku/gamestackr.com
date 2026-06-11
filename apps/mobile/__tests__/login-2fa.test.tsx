/**
 * Tests du login mobile en deux temps (2FA).
 *
 * Login direct (`authenticated`) → navigation. Login `2fa_required` → bascule
 * sur l'écran de saisie du code (le pendingToken reste en mémoire, jamais en
 * SecureStore) → `completeTwoFactorLogin` (code TOTP ou code de récupération).
 */

import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import LoginScreen from "@/../app/login";

const mockLoginMutate = jest.fn();
const mockCompleteMutate = jest.fn();
const mockAcceptTermsMutate = jest.fn();
const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockShow = jest.fn();

jest.mock("@/api/queries", () => ({
  api: {
    useLogin: () => ({ mutate: mockLoginMutate, isPending: false }),
    useCompleteTwoFactorLogin: () => ({ mutate: mockCompleteMutate, isPending: false }),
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

const SAFE_AREA = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function wrapper({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={SAFE_AREA}>{children}</SafeAreaProvider>;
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
});
