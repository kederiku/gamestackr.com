/**
 * Tests du flux 2FA côté profil mobile.
 *
 * Setup : `useTotpSetup` (QR + secret) → saisie du premier code →
 * `useTotpConfirm` → affichage UNIQUE des codes de récupération. Lien
 * tap-to-open via Linking. Désactivation : `useTotpDisable` (mdp + code).
 */

import { fireEvent, render, screen } from "@testing-library/react-native";
import * as Linking from "expo-linking";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { TwoFactorManageModal } from "@/security/TwoFactorManageModal";
import { TwoFactorSetupModal } from "@/security/TwoFactorSetupModal";
import { SAFE_AREA_METRICS } from "./test-utils";

const mockSetupMutate = jest.fn();
const mockConfirmMutate = jest.fn();
const mockDisableMutate = jest.fn();
const mockRegenerateMutate = jest.fn();
const mockShow = jest.fn();

jest.mock("@/api/queries", () => ({
  api: {
    useTotpSetup: () => ({ mutate: mockSetupMutate, isPending: false }),
    useTotpConfirm: () => ({ mutate: mockConfirmMutate, isPending: false }),
    useTotpDisable: () => ({ mutate: mockDisableMutate, isPending: false }),
    useRegenerateRecoveryCodes: () => ({ mutate: mockRegenerateMutate, isPending: false }),
  },
}));

jest.mock("@/components/Toast", () => ({
  useToast: () => ({ show: mockShow }),
}));

jest.mock("expo-image", () => {
  const { View } = require("react-native");
  return { Image: (props: Record<string, unknown>) => <View {...props} /> };
});

jest.mock("expo-linking", () => ({ openURL: jest.fn(() => Promise.resolve()) }));

const SETUP = {
  secret: "JBSWY3DPEHPK3PXP",
  provisioning_uri: "otpauth://totp/Gamestackr:alice?secret=JBSWY3DPEHPK3PXP",
  qr_png: "data:image/png;base64,AAAA",
};

function wrapper({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>{children}</SafeAreaProvider>;
}

describe("TwoFactorSetupModal", () => {
  beforeEach(() => {
    mockSetupMutate.mockReset();
    mockConfirmMutate.mockReset();
    mockShow.mockClear();
    (Linking.openURL as jest.Mock).mockClear();
  });

  it("démarre le setup à l'ouverture et affiche le secret + le QR", () => {
    mockSetupMutate.mockImplementation((_input, opts) => opts?.onSuccess?.(SETUP));
    render(<TwoFactorSetupModal visible onClose={jest.fn()} />, { wrapper });

    expect(mockSetupMutate).toHaveBeenCalled();
    expect(screen.getByTestId("totp-qr")).toBeTruthy();
    expect(screen.getByText(SETUP.secret)).toBeTruthy();
  });

  it("ouvre l'application d'authentification via l'URI otpauth", () => {
    mockSetupMutate.mockImplementation((_input, opts) => opts?.onSuccess?.(SETUP));
    render(<TwoFactorSetupModal visible onClose={jest.fn()} />, { wrapper });

    fireEvent.press(screen.getByTestId("totp-open-authenticator"));
    expect(Linking.openURL).toHaveBeenCalledWith(SETUP.provisioning_uri);
  });

  it("confirme avec le code ET le mot de passe puis affiche les codes de récupération une fois", () => {
    mockSetupMutate.mockImplementation((_input, opts) => opts?.onSuccess?.(SETUP));
    mockConfirmMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ recovery_codes: ["AAAA-1111", "BBBB-2222"] }),
    );
    render(<TwoFactorSetupModal visible onClose={jest.fn()} />, { wrapper });

    fireEvent.changeText(screen.getByTestId("totp-confirm-code"), "445566");
    fireEvent.changeText(screen.getByTestId("totp-confirm-password"), "myPassword1");
    fireEvent.press(screen.getByTestId("totp-confirm-submit"));

    // La confirmation exige désormais le mot de passe (réauth anti-verrouillage).
    expect(mockConfirmMutate).toHaveBeenCalledWith(
      { code: "445566", password: "myPassword1" },
      expect.any(Object),
    );
    expect(screen.getByTestId("recovery-codes")).toBeTruthy();
    expect(screen.getByText("AAAA-1111")).toBeTruthy();
    expect(screen.getByText("BBBB-2222")).toBeTruthy();
    // a11y : la liste des codes est exposée comme `list` au lecteur d'écran.
    expect(screen.getByLabelText("2 codes de récupération")).toBeTruthy();
    // Le partage natif des codes est disponible dans le flux setup.
    expect(screen.getByTestId("recovery-codes-share")).toBeTruthy();
  });

  it("n'envoie pas la confirmation tant que le mot de passe est vide", () => {
    mockSetupMutate.mockImplementation((_input, opts) => opts?.onSuccess?.(SETUP));
    render(<TwoFactorSetupModal visible onClose={jest.fn()} />, { wrapper });

    // Code complet mais sans mot de passe : le bouton reste inactif.
    fireEvent.changeText(screen.getByTestId("totp-confirm-code"), "445566");
    fireEvent.press(screen.getByTestId("totp-confirm-submit"));

    expect(mockConfirmMutate).not.toHaveBeenCalled();
  });

  it("affiche « Mot de passe incorrect » quand le backend rejette le mot de passe", () => {
    mockSetupMutate.mockImplementation((_input, opts) => opts?.onSuccess?.(SETUP));
    mockConfirmMutate.mockImplementation((_input, opts) =>
      opts?.onError?.({ body: { detail: "Mot de passe incorrect." } }),
    );
    render(<TwoFactorSetupModal visible onClose={jest.fn()} />, { wrapper });

    fireEvent.changeText(screen.getByTestId("totp-confirm-code"), "445566");
    fireEvent.changeText(screen.getByTestId("totp-confirm-password"), "wrong");
    fireEvent.press(screen.getByTestId("totp-confirm-submit"));

    expect(screen.getByTestId("totp-confirm-error")).toHaveTextContent(/mot de passe incorrect/i);
  });

  it("expose un accessibilityLabel sur le champ mot de passe de confirmation", () => {
    mockSetupMutate.mockImplementation((_input, opts) => opts?.onSuccess?.(SETUP));
    render(<TwoFactorSetupModal visible onClose={jest.fn()} />, { wrapper });

    expect(screen.getByLabelText("Mot de passe")).toBeTruthy();
  });
});

describe("TwoFactorManageModal — disable", () => {
  beforeEach(() => {
    mockDisableMutate.mockReset();
    mockRegenerateMutate.mockReset();
    mockShow.mockClear();
  });

  it("désactive la 2FA avec mot de passe + code", () => {
    mockDisableMutate.mockImplementation((_input, opts) => opts?.onSuccess?.());
    const onClose = jest.fn();
    render(<TwoFactorManageModal mode="disable" visible onClose={onClose} />, { wrapper });

    fireEvent.changeText(screen.getByTestId("totp-manage-password"), "myPassword1");
    fireEvent.changeText(screen.getByTestId("totp-manage-code"), "778899");
    fireEvent.press(screen.getByTestId("totp-manage-submit"));

    expect(mockDisableMutate).toHaveBeenCalledWith(
      { password: "myPassword1", code: "778899" },
      expect.any(Object),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it("régénère les codes et les affiche (avec un code de récupération)", () => {
    mockRegenerateMutate.mockImplementation((_input, opts) =>
      opts?.onSuccess?.({ recovery_codes: ["CCCC-3333"] }),
    );
    render(<TwoFactorManageModal mode="regenerate" visible onClose={jest.fn()} />, { wrapper });

    fireEvent.changeText(screen.getByTestId("totp-manage-password"), "myPassword1");
    fireEvent.press(screen.getByTestId("totp-manage-toggle-mode"));
    fireEvent.changeText(screen.getByTestId("totp-manage-recovery"), "ZZZZ-9999");
    fireEvent.press(screen.getByTestId("totp-manage-submit"));

    expect(mockRegenerateMutate).toHaveBeenCalledWith(
      { password: "myPassword1", recovery_code: "ZZZZ-9999" },
      expect.any(Object),
    );
    expect(screen.getByText("CCCC-3333")).toBeTruthy();
    // Le partage natif des codes est aussi disponible dans le flux regenerate.
    expect(screen.getByTestId("recovery-codes-share")).toBeTruthy();
  });

  it("expose des accessibilityLabel sur les champs de réauth", () => {
    render(<TwoFactorManageModal mode="disable" visible onClose={jest.fn()} />, { wrapper });

    // Le champ mot de passe et le champ code (OtpField) sont étiquetés pour
    // le lecteur d'écran ; en mode récupération, le champ dédié l'est aussi.
    expect(screen.getByLabelText("Mot de passe")).toBeTruthy();
    expect(screen.getByLabelText("Code de l'application")).toBeTruthy();

    fireEvent.press(screen.getByTestId("totp-manage-toggle-mode"));
    expect(screen.getByLabelText("Code de récupération")).toBeTruthy();
  });
});
