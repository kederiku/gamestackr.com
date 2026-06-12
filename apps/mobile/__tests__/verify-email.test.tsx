/**
 * Tests de la vérification de compte par code — saisie + confirmation
 * (`useVerifyEmail`), renvoi du code (`useRequestEmailCode`, message neutre,
 * cooldown 30 s), erreur de code invalide, et accès direct sans param
 * `?email=` (champ e-mail saisissable — parité web verifier-email).
 */

import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import VerifyEmailScreen from "@/../app/verify-email";
import { SAFE_AREA_METRICS } from "./test-utils";

const mockVerifyMutate = jest.fn();
const mockRequestMutate = jest.fn();
const mockReplace = jest.fn();
const mockShow = jest.fn();

// Params de route pilotés par test : avec `email` (arrivée depuis
// l'inscription) ou sans (accès direct / deep link).
const mockSearchParams: Record<string, string | undefined> = {};

jest.mock("@/api/queries", () => ({
  api: {
    useVerifyEmail: () => ({ mutate: mockVerifyMutate, isPending: false }),
    useRequestEmailCode: () => ({ mutate: mockRequestMutate, isPending: false }),
  },
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  useLocalSearchParams: () => mockSearchParams,
}));

jest.mock("@/components/Toast", () => ({
  useToast: () => ({ show: mockShow }),
}));

function wrapper({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>{children}</SafeAreaProvider>;
}

describe("VerifyEmailScreen", () => {
  beforeEach(() => {
    mockVerifyMutate.mockReset();
    mockRequestMutate.mockReset();
    mockReplace.mockClear();
    mockShow.mockClear();
    for (const key of Object.keys(mockSearchParams)) {
      delete mockSearchParams[key];
    }
    mockSearchParams.email = "newuser@example.com";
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

  it("avec param `?email=` : le champ e-mail n'est pas affiché (e-mail figé)", () => {
    render(<VerifyEmailScreen />, { wrapper });
    expect(screen.queryByTestId("verify-email-input")).toBeNull();
  });

  // ── Accès direct (sans param `?email=`) ─────────────────────────────────────

  it("accès direct : le champ e-mail est saisissable et la soumission fonctionne", () => {
    // Sans param, l'écran ne doit PAS être mort : l'utilisateur saisit son
    // e-mail manuellement (reprise du flow après avoir quitté l'app).
    delete mockSearchParams.email;
    mockVerifyMutate.mockImplementation((_input, opts) => opts?.onSuccess?.());
    render(<VerifyEmailScreen />, { wrapper });

    fireEvent.changeText(screen.getByTestId("verify-email-input"), "reprise@example.com");
    fireEvent.changeText(screen.getByTestId("verify-code"), "445566");
    fireEvent.press(screen.getByTestId("verify-submit"));

    expect(mockVerifyMutate).toHaveBeenCalledWith(
      { email: "reprise@example.com", code: "445566" },
      expect.any(Object),
    );
    expect(mockReplace).toHaveBeenCalledWith("/login");
  });

  it("accès direct : le renvoi utilise l'e-mail saisi manuellement", () => {
    delete mockSearchParams.email;
    mockRequestMutate.mockImplementation((_input, opts) => opts?.onSuccess?.());
    render(<VerifyEmailScreen />, { wrapper });

    fireEvent.changeText(screen.getByTestId("verify-email-input"), "reprise@example.com");
    fireEvent.press(screen.getByTestId("verify-resend"));

    expect(mockRequestMutate).toHaveBeenCalledWith(
      { email: "reprise@example.com" },
      expect.any(Object),
    );
  });

  it("accès direct sans e-mail saisi : submit et renvoi restent inactifs", () => {
    delete mockSearchParams.email;
    render(<VerifyEmailScreen />, { wrapper });

    fireEvent.changeText(screen.getByTestId("verify-code"), "112233");
    fireEvent.press(screen.getByTestId("verify-submit"));
    fireEvent.press(screen.getByTestId("verify-resend"));

    expect(mockVerifyMutate).not.toHaveBeenCalled();
    expect(mockRequestMutate).not.toHaveBeenCalled();
  });

  // ── Cooldown de renvoi ──────────────────────────────────────────────────────

  describe("cooldown de renvoi (timers contrôlés)", () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      // clearAllTimers évite le warning "state update outside act" des ticks
      // restants après le démontage (même pattern que toast.test.tsx).
      jest.clearAllTimers();
      jest.useRealTimers();
    });

    it("bloque le renvoi pendant 30 s puis le réactive", () => {
      mockRequestMutate.mockImplementation((_input, opts) => opts?.onSuccess?.());
      render(<VerifyEmailScreen />, { wrapper });

      fireEvent.press(screen.getByTestId("verify-resend"));
      expect(mockRequestMutate).toHaveBeenCalledTimes(1);

      // Pendant le cooldown : libellé avec décompte, re-presser ne renvoie pas.
      expect(screen.getByText(/Renvoyer le code \(30s\)/)).toBeTruthy();
      fireEvent.press(screen.getByTestId("verify-resend"));
      expect(mockRequestMutate).toHaveBeenCalledTimes(1);

      // Après 30 s : le renvoi redevient actif. Un act() par tick : chaque
      // setTimeout suivant n'est planifié qu'après le flush React du précédent
      // (décompte chaîné dans le useEffect).
      for (let i = 0; i < 30; i++) {
        act(() => {
          jest.advanceTimersByTime(1_000);
        });
      }
      fireEvent.press(screen.getByTestId("verify-resend"));
      expect(mockRequestMutate).toHaveBeenCalledTimes(2);
    });
  });
});
