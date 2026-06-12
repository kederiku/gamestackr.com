/**
 * Tests de la modale de changement de mot de passe.
 *
 * Particularité mobile : le backend RÉVOQUE la session Bearer au changement, donc
 * au succès la modale rejoue le login (username courant + nouveau mot de passe)
 * pour reposer des tokens neufs. Si la réauth échoue (ou username indisponible),
 * elle déconnecte et renvoie vers /login. On couvre : réauth heureuse, repli
 * logout sur échec de réauth, repli sans username, erreur de mot de passe actuel,
 * indicateur de force, confirmation du nouveau mot de passe (mismatch bloquant,
 * parité web ChangePasswordForm) et toggle œil de visibilité (pattern login.tsx).
 */

import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ChangePasswordModal } from "@/security/ChangePasswordModal";
import { mockRouter, SAFE_AREA_METRICS } from "./test-utils";

const mockChangeMutate = jest.fn();
const mockLoginMutate = jest.fn();
const mockShow = jest.fn();
const mockLogout = jest.fn();
const meValue: { username: string } | null = { username: "alice" };

jest.mock("@/api/queries", () => ({
  api: {
    useChangePassword: () => ({ mutate: mockChangeMutate, isPending: false }),
    useLogin: () => ({ mutate: mockLoginMutate, isPending: false }),
    useMe: () => ({ data: meValue }),
  },
}));

jest.mock("@/auth/store", () => ({
  useAuthStore: { getState: () => ({ logout: mockLogout }) },
}));

// expo-router : mock global de jest.setup.ts — mockRouter.replace pour assertions.

jest.mock("@/components/Toast", () => ({
  useToast: () => ({ show: mockShow }),
}));

function wrapper({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>{children}</SafeAreaProvider>;
}

function submitForm() {
  fireEvent.changeText(screen.getByTestId("change-password-current"), "oldPass123");
  fireEvent.changeText(screen.getByTestId("change-password-new"), "N3wStr0ngPass!");
  fireEvent.changeText(screen.getByTestId("change-password-confirm"), "N3wStr0ngPass!");
  fireEvent.press(screen.getByTestId("change-password-submit"));
}

describe("ChangePasswordModal", () => {
  beforeEach(() => {
    mockChangeMutate.mockReset();
    mockLoginMutate.mockReset();
    mockShow.mockClear();
    // mockRouter.replace remis à zéro automatiquement par jest.setup.ts
    mockLogout.mockClear();
    meValue.username = "alice";
  });

  it("rejoue le login avec le nouveau mot de passe puis ferme au succès", () => {
    mockChangeMutate.mockImplementation((_input, opts) => opts?.onSuccess?.({ user: { id: 1 } }));
    // `useLogin` résout avec une union discriminée par `status` : ici la session
    // est bien rétablie (`authenticated`).
    mockLoginMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ status: "authenticated", user: { id: 1 } }),
    );
    const onClose = jest.fn();
    render(<ChangePasswordModal visible onClose={onClose} />, { wrapper });

    submitForm();

    expect(mockChangeMutate).toHaveBeenCalledWith(
      { current_password: "oldPass123", new_password: "N3wStr0ngPass!" },
      expect.any(Object),
    );
    // Réauth immédiate avec le username courant + le NOUVEAU mot de passe.
    expect(mockLoginMutate).toHaveBeenCalledWith(
      { username: "alice", password: "N3wStr0ngPass!" },
      expect.any(Object),
    );
    expect(mockShow).toHaveBeenCalledWith("Mot de passe modifié", "success");
    expect(onClose).toHaveBeenCalled();
    expect(mockLogout).not.toHaveBeenCalled();
  });

  it("déconnecte et renvoie vers /login si la réauth réclame la 2FA (2fa_required)", () => {
    mockChangeMutate.mockImplementation((_input, opts) => opts?.onSuccess?.({ user: { id: 1 } }));
    // Compte 2FA : `useLogin` NE throw PAS, il résout avec `2fa_required` SANS
    // poser de session. Sans traitement explicite, l'utilisateur resterait sans
    // session (Bearer révoqué) ET sans redirection.
    mockLoginMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ status: "2fa_required", pendingToken: "pending-xyz" }),
    );
    const onClose = jest.fn();
    render(<ChangePasswordModal visible onClose={onClose} />, { wrapper });

    submitForm();

    expect(mockLoginMutate).toHaveBeenCalled();
    // On ne montre PAS le toast de succès silencieux : on bascule sur le repli.
    expect(mockShow).not.toHaveBeenCalledWith("Mot de passe modifié", "success");
    expect(mockLogout).toHaveBeenCalled();
    expect(mockRouter.replace).toHaveBeenCalledWith("/login");
    expect(mockShow).toHaveBeenCalledWith("Mot de passe modifié — reconnecte-toi", "info");
  });

  it("déconnecte et renvoie vers /login si la réauth échoue", () => {
    mockChangeMutate.mockImplementation((_input, opts) => opts?.onSuccess?.({ user: { id: 1 } }));
    mockLoginMutate.mockImplementation((_input, opts) => opts?.onError?.(new Error("denied")));
    render(<ChangePasswordModal visible onClose={jest.fn()} />, { wrapper });

    submitForm();

    expect(mockLogout).toHaveBeenCalled();
    expect(mockRouter.replace).toHaveBeenCalledWith("/login");
    expect(mockShow).toHaveBeenCalledWith("Mot de passe modifié — reconnecte-toi", "info");
  });

  it("déconnecte et renvoie vers /login si l'username est indisponible", () => {
    meValue.username = "";
    mockChangeMutate.mockImplementation((_input, opts) => opts?.onSuccess?.({ user: { id: 1 } }));
    render(<ChangePasswordModal visible onClose={jest.fn()} />, { wrapper });

    submitForm();

    // Sans username on ne peut pas rejouer le login : repli logout direct.
    expect(mockLoginMutate).not.toHaveBeenCalled();
    expect(mockLogout).toHaveBeenCalled();
    expect(mockRouter.replace).toHaveBeenCalledWith("/login");
  });

  it("affiche l'erreur quand le mot de passe actuel est incorrect", () => {
    mockChangeMutate.mockImplementation((_input, opts) =>
      opts?.onError?.({ body: { current_password: ["Mot de passe incorrect."] } }),
    );
    render(<ChangePasswordModal visible onClose={jest.fn()} />, { wrapper });

    fireEvent.changeText(screen.getByTestId("change-password-current"), "wrong");
    fireEvent.changeText(screen.getByTestId("change-password-new"), "N3wStr0ngPass!");
    fireEvent.changeText(screen.getByTestId("change-password-confirm"), "N3wStr0ngPass!");
    fireEvent.press(screen.getByTestId("change-password-submit"));

    expect(screen.getByTestId("change-password-error")).toHaveTextContent(/actuel incorrect/i);
    expect(mockLoginMutate).not.toHaveBeenCalled();
  });

  it("affiche l'indicateur de force du nouveau mot de passe", () => {
    render(<ChangePasswordModal visible onClose={jest.fn()} />, { wrapper });
    expect(screen.queryByTestId("password-strength")).toBeNull();

    fireEvent.changeText(screen.getByTestId("change-password-new"), "N3wStr0ngPass!");
    expect(screen.getByTestId("password-strength")).toBeTruthy();
  });

  it("bloque la soumission et affiche l'erreur quand la confirmation diffère", () => {
    render(<ChangePasswordModal visible onClose={jest.fn()} />, { wrapper });

    fireEvent.changeText(screen.getByTestId("change-password-current"), "oldPass123");
    fireEvent.changeText(screen.getByTestId("change-password-new"), "N3wStr0ngPass!");
    fireEvent.changeText(screen.getByTestId("change-password-confirm"), "Aut3eMotDePasse!");

    // Mismatch affiché en direct (pattern register.tsx).
    expect(screen.getByTestId("change-password-mismatch")).toHaveTextContent(/ne correspondent/i);

    // Soumission bloquée : aucune mutation déclenchée.
    fireEvent.press(screen.getByTestId("change-password-submit"));
    expect(mockChangeMutate).not.toHaveBeenCalled();

    // Correction de la confirmation → l'erreur disparaît et la soumission passe.
    fireEvent.changeText(screen.getByTestId("change-password-confirm"), "N3wStr0ngPass!");
    expect(screen.queryByTestId("change-password-mismatch")).toBeNull();
    fireEvent.press(screen.getByTestId("change-password-submit"));
    expect(mockChangeMutate).toHaveBeenCalledWith(
      { current_password: "oldPass123", new_password: "N3wStr0ngPass!" },
      expect.any(Object),
    );
  });

  it("ne soumet pas tant que la confirmation est vide", () => {
    render(<ChangePasswordModal visible onClose={jest.fn()} />, { wrapper });

    fireEvent.changeText(screen.getByTestId("change-password-current"), "oldPass123");
    fireEvent.changeText(screen.getByTestId("change-password-new"), "N3wStr0ngPass!");
    fireEvent.press(screen.getByTestId("change-password-submit"));

    expect(mockChangeMutate).not.toHaveBeenCalled();
  });

  it("toggle œil : révèle puis masque les champs nouveau + confirmation", () => {
    render(<ChangePasswordModal visible onClose={jest.fn()} />, { wrapper });

    // Masqués par défaut.
    expect(screen.getByTestId("change-password-new").props.secureTextEntry).toBe(true);
    expect(screen.getByTestId("change-password-confirm").props.secureTextEntry).toBe(true);

    // Un seul toggle pour les deux champs (vérification visuelle de la
    // correspondance) — le champ actuel reste masqué.
    fireEvent.press(screen.getByTestId("change-password-visibility"));
    expect(screen.getByTestId("change-password-new").props.secureTextEntry).toBe(false);
    expect(screen.getByTestId("change-password-confirm").props.secureTextEntry).toBe(false);
    expect(screen.getByTestId("change-password-current").props.secureTextEntry).toBe(true);

    fireEvent.press(screen.getByTestId("change-password-visibility"));
    expect(screen.getByTestId("change-password-new").props.secureTextEntry).toBe(true);
  });
});
