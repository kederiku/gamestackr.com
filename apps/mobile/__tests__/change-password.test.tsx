/**
 * Tests de la modale de changement de mot de passe — soumission heureuse
 * (current + new), erreur de mot de passe actuel incorrect, et indicateur de
 * force du nouveau mot de passe.
 */

import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ChangePasswordModal } from "@/security/ChangePasswordModal";

const mockChangeMutate = jest.fn();
const mockShow = jest.fn();

jest.mock("@/api/queries", () => ({
  api: {
    useChangePassword: () => ({ mutate: mockChangeMutate, isPending: false }),
  },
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

describe("ChangePasswordModal", () => {
  beforeEach(() => {
    mockChangeMutate.mockReset();
    mockShow.mockClear();
  });

  it("soumet current + new puis ferme au succès", () => {
    mockChangeMutate.mockImplementation((_input, opts) => opts?.onSuccess?.({ user: { id: 1 } }));
    const onClose = jest.fn();
    render(<ChangePasswordModal visible onClose={onClose} />, { wrapper });

    fireEvent.changeText(screen.getByTestId("change-password-current"), "oldPass123");
    fireEvent.changeText(screen.getByTestId("change-password-new"), "N3wStr0ngPass!");
    fireEvent.press(screen.getByTestId("change-password-submit"));

    expect(mockChangeMutate).toHaveBeenCalledWith(
      { current_password: "oldPass123", new_password: "N3wStr0ngPass!" },
      expect.any(Object),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it("affiche l'erreur quand le mot de passe actuel est incorrect", () => {
    mockChangeMutate.mockImplementation((_input, opts) =>
      opts?.onError?.({ body: { current_password: ["Mot de passe incorrect."] } }),
    );
    render(<ChangePasswordModal visible onClose={jest.fn()} />, { wrapper });

    fireEvent.changeText(screen.getByTestId("change-password-current"), "wrong");
    fireEvent.changeText(screen.getByTestId("change-password-new"), "N3wStr0ngPass!");
    fireEvent.press(screen.getByTestId("change-password-submit"));

    expect(screen.getByTestId("change-password-error")).toHaveTextContent(/actuel incorrect/i);
  });

  it("affiche l'indicateur de force du nouveau mot de passe", () => {
    render(<ChangePasswordModal visible onClose={jest.fn()} />, { wrapper });
    expect(screen.queryByTestId("password-strength")).toBeNull();

    fireEvent.changeText(screen.getByTestId("change-password-new"), "N3wStr0ngPass!");
    expect(screen.getByTestId("password-strength")).toBeTruthy();
  });
});
