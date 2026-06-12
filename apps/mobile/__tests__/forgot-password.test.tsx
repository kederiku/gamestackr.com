/**
 * Tests de l'écran mot de passe oublié — deux étapes (e-mail puis code +
 * nouveau mdp), message anti-énumération neutre, erreur backend
 * (`{ new_password: [...] }`) remontée, raccourci « déjà reçu un code ? »
 * vers l'étape confirm, et renvoi de code avec cooldown 30 s (parité web).
 */

import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import ForgotPasswordScreen from "@/../app/forgot-password";
import { mockRouter, SAFE_AREA_METRICS } from "./test-utils";

const mockRequestMutate = jest.fn();
const mockConfirmMutate = jest.fn();
const mockShow = jest.fn();

jest.mock("@/api/queries", () => ({
  api: {
    useRequestPasswordReset: () => ({ mutate: mockRequestMutate, isPending: false }),
    useConfirmPasswordReset: () => ({ mutate: mockConfirmMutate, isPending: false }),
  },
}));

// expo-router : mock global de jest.setup.ts — mockRouter.replace pour assertions.

jest.mock("@/components/Toast", () => ({
  useToast: () => ({ show: mockShow }),
}));

function wrapper({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>{children}</SafeAreaProvider>;
}

describe("ForgotPasswordScreen", () => {
  beforeEach(() => {
    mockRequestMutate.mockReset();
    mockConfirmMutate.mockReset();
    // mockRouter.replace remis à zéro automatiquement par jest.setup.ts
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
    expect(mockRouter.replace).toHaveBeenCalledWith("/login");
  });

  it("raccourci « déjà reçu un code ? » → saute à l'étape confirm sans envoyer d'e-mail", () => {
    // Reprise du flow : l'utilisateur a déjà un code (session précédente).
    // Le saut est purement local — aucun appel API, donc pas de cooldown posé.
    render(<ForgotPasswordScreen />, { wrapper });

    fireEvent.changeText(screen.getByTestId("forgot-email"), "alice@example.com");
    fireEvent.press(screen.getByTestId("forgot-skip-to-confirm"));

    expect(mockRequestMutate).not.toHaveBeenCalled();
    expect(screen.getByTestId("forgot-code")).toBeTruthy();
    // L'e-mail saisi est repris dans le bandeau de l'étape confirm.
    expect(screen.getByText(/Code envoyé à alice@example\.com/)).toBeTruthy();
  });

  it("raccourci inactif tant que l'e-mail n'est pas saisi", () => {
    render(<ForgotPasswordScreen />, { wrapper });

    fireEvent.press(screen.getByTestId("forgot-skip-to-confirm"));

    // On reste sur l'étape 1 : le champ code n'apparaît pas.
    expect(screen.queryByTestId("forgot-code")).toBeNull();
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

  // ── Renvoi de code à l'étape confirm ────────────────────────────────────────

  describe("renvoi de code avec cooldown (timers contrôlés)", () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      // clearAllTimers évite le warning "state update outside act" des ticks
      // restants après le démontage (même pattern que toast.test.tsx).
      jest.clearAllTimers();
      jest.useRealTimers();
    });

    it("renvoie un code (message neutre), bloque 30 s, puis se réactive", () => {
      mockRequestMutate.mockImplementation((_input, opts) => opts?.onSuccess?.());
      render(<ForgotPasswordScreen />, { wrapper });

      // Étape 1 → confirm (1er appel : la demande initiale).
      fireEvent.changeText(screen.getByTestId("forgot-email"), "alice@example.com");
      fireEvent.press(screen.getByTestId("forgot-request-submit"));
      expect(mockRequestMutate).toHaveBeenCalledTimes(1);

      // Renvoi : 2e appel avec le même e-mail, message anti-énumération neutre.
      fireEvent.press(screen.getByTestId("forgot-resend"));
      expect(mockRequestMutate).toHaveBeenCalledTimes(2);
      expect(mockRequestMutate).toHaveBeenLastCalledWith(
        { email: "alice@example.com" },
        expect.any(Object),
      );
      expect(mockShow).toHaveBeenLastCalledWith(
        expect.stringMatching(/si un compte existe/i),
        "info",
      );

      // Pendant le cooldown : libellé avec décompte, re-presser ne renvoie pas.
      expect(screen.getByText(/Renvoyer un code \(30s\)/)).toBeTruthy();
      fireEvent.press(screen.getByTestId("forgot-resend"));
      expect(mockRequestMutate).toHaveBeenCalledTimes(2);

      // Le renvoi ne perd pas le code déjà saisi.
      fireEvent.changeText(screen.getByTestId("forgot-code"), "654321");

      // Après 30 s : le renvoi redevient actif. Un act() par tick : chaque
      // setTimeout suivant n'est planifié qu'après le flush React du précédent
      // (décompte chaîné dans le useEffect).
      for (let i = 0; i < 30; i++) {
        act(() => {
          jest.advanceTimersByTime(1_000);
        });
      }
      fireEvent.press(screen.getByTestId("forgot-resend"));
      expect(mockRequestMutate).toHaveBeenCalledTimes(3);

      // Le code saisi est toujours là après le renvoi (pas de reset du form).
      expect(screen.getByTestId("forgot-code").props.value).toBe("654321");
    });

    it("le saut direct vers confirm n'arme pas le cooldown (renvoi immédiat possible)", () => {
      mockRequestMutate.mockImplementation((_input, opts) => opts?.onSuccess?.());
      render(<ForgotPasswordScreen />, { wrapper });

      fireEvent.changeText(screen.getByTestId("forgot-email"), "alice@example.com");
      fireEvent.press(screen.getByTestId("forgot-skip-to-confirm"));

      // Aucun envoi n'a eu lieu → « Renvoyer un code » est immédiatement actif.
      fireEvent.press(screen.getByTestId("forgot-resend"));
      expect(mockRequestMutate).toHaveBeenCalledTimes(1);
      expect(mockRequestMutate).toHaveBeenCalledWith(
        { email: "alice@example.com" },
        expect.any(Object),
      );
    });
  });
});
