/**
 * Tests de l'orchestrateur SecuritySection.
 *
 * Vérifie que les bonnes rows sont affichées selon l'état 2FA
 * et que les taps ouvrent les bonnes modales avec les bons modes.
 * Les trois modales enfants (ChangePasswordModal, TwoFactorSetupModal,
 * TwoFactorManageModal) sont mockées pour n'asserter que les props
 * `visible` / `mode` passées par l'orchestrateur.
 *
 * Convention Jest : les variables référencées dans une factory jest.mock()
 * doivent être préfixées par `mock` (insensible à la casse) pour contourner
 * la restriction de portée du hoisting Babel.
 */

import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SecuritySection } from "@/security/SecuritySection";
import { SAFE_AREA_METRICS } from "./test-utils";

// ─── Spies (préfixe `mock` requis par le hoisting Babel de jest.mock) ─────────
const mockChangePasswordVisible = jest.fn();
const mockSetupVisible = jest.fn();
const mockManageVisible = jest.fn();
const mockManageMode = jest.fn();

jest.mock("@/security/ChangePasswordModal", () => ({
  ChangePasswordModal: ({ visible, onClose }: { visible: boolean; onClose: () => void }) => {
    mockChangePasswordVisible(visible);
    const { Pressable, Text } = require("react-native");
    return (
      <Pressable testID="mock-change-password-close" onPress={onClose}>
        <Text>ChangePasswordModal visible={String(visible)}</Text>
      </Pressable>
    );
  },
}));

jest.mock("@/security/TwoFactorSetupModal", () => ({
  TwoFactorSetupModal: ({ visible, onClose }: { visible: boolean; onClose: () => void }) => {
    mockSetupVisible(visible);
    const { Pressable, Text } = require("react-native");
    return (
      <Pressable testID="mock-setup-close" onPress={onClose}>
        <Text>TwoFactorSetupModal visible={String(visible)}</Text>
      </Pressable>
    );
  },
}));

jest.mock("@/security/TwoFactorManageModal", () => ({
  TwoFactorManageModal: ({
    visible,
    mode,
    onClose,
  }: {
    visible: boolean;
    mode: string;
    onClose: () => void;
  }) => {
    mockManageVisible(visible);
    mockManageMode(mode);
    const { Pressable, Text } = require("react-native");
    return (
      <Pressable testID="mock-manage-close" onPress={onClose}>
        <Text>
          TwoFactorManageModal visible={String(visible)} mode={mode}
        </Text>
      </Pressable>
    );
  },
}));

// ─── Mock api.useMe ───────────────────────────────────────────────────────────
// Objet mutable pour contrôler two_factor_enabled entre tests.
const mockMeData: { two_factor_enabled: boolean } = { two_factor_enabled: false };

jest.mock("@/api/queries", () => ({
  api: {
    useMe: () => ({ data: mockMeData }),
  },
}));

// ─── Wrapper minimal ──────────────────────────────────────────────────────────
function wrapper({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>{children}</SafeAreaProvider>;
}

beforeEach(() => {
  mockMeData.two_factor_enabled = false;
  mockChangePasswordVisible.mockReset();
  mockSetupVisible.mockReset();
  mockManageVisible.mockReset();
  mockManageMode.mockReset();
});

// ─── 2FA désactivée ───────────────────────────────────────────────────────────
describe("SecuritySection — 2FA désactivée", () => {
  it("affiche la row 'Changer le mot de passe' et 'Activer la 2FA', pas de zone de danger", () => {
    render(<SecuritySection />, { wrapper });

    expect(screen.getByTestId("security-change-password")).toBeTruthy();
    expect(screen.getByTestId("security-enable-2fa")).toBeTruthy();
    expect(screen.queryByTestId("security-2fa-status")).toBeNull();
    expect(screen.queryByTestId("security-regenerate-codes")).toBeNull();
    expect(screen.queryByTestId("security-disable-2fa")).toBeNull();
  });

  it("tap 'Activer la 2FA' → TwoFactorSetupModal devient visible", () => {
    render(<SecuritySection />, { wrapper });

    fireEvent.press(screen.getByTestId("security-enable-2fa"));

    expect(mockSetupVisible).toHaveBeenCalledWith(true);
  });

  it("tap 'Changer le mot de passe' → ChangePasswordModal devient visible", () => {
    render(<SecuritySection />, { wrapper });

    fireEvent.press(screen.getByTestId("security-change-password"));

    expect(mockChangePasswordVisible).toHaveBeenCalledWith(true);
  });

  it("fermeture de TwoFactorSetupModal via onClose → état resetté (re-tap rouvre)", () => {
    render(<SecuritySection />, { wrapper });

    // Ouvrir
    fireEvent.press(screen.getByTestId("security-enable-2fa"));
    expect(mockSetupVisible).toHaveBeenLastCalledWith(true);

    // Fermer via le bouton exposé par le mock
    fireEvent.press(screen.getByTestId("mock-setup-close"));
    expect(mockSetupVisible).toHaveBeenLastCalledWith(false);

    // Re-tap : doit rouvrir
    fireEvent.press(screen.getByTestId("security-enable-2fa"));
    expect(mockSetupVisible).toHaveBeenLastCalledWith(true);
  });
});

// ─── 2FA activée ─────────────────────────────────────────────────────────────
describe("SecuritySection — 2FA activée", () => {
  beforeEach(() => {
    mockMeData.two_factor_enabled = true;
  });

  it("affiche statut + régénérer + zone de danger 'Désactiver la 2FA', pas le bouton d'activation", () => {
    render(<SecuritySection />, { wrapper });

    expect(screen.getByTestId("security-2fa-status")).toBeTruthy();
    expect(screen.getByTestId("security-regenerate-codes")).toBeTruthy();
    expect(screen.getByTestId("security-disable-2fa")).toBeTruthy();
    expect(screen.queryByTestId("security-enable-2fa")).toBeNull();
  });

  it("tap 'Gérer la double authentification' (statut) → TwoFactorManageModal mode 'regenerate'", () => {
    render(<SecuritySection />, { wrapper });

    fireEvent.press(screen.getByTestId("security-2fa-status"));

    expect(mockManageVisible).toHaveBeenCalledWith(true);
    expect(mockManageMode).toHaveBeenCalledWith("regenerate");
  });

  it("tap 'Régénérer les codes de récupération' → TwoFactorManageModal mode 'regenerate'", () => {
    render(<SecuritySection />, { wrapper });

    fireEvent.press(screen.getByTestId("security-regenerate-codes"));

    expect(mockManageVisible).toHaveBeenCalledWith(true);
    expect(mockManageMode).toHaveBeenCalledWith("regenerate");
  });

  it("tap 'Désactiver la 2FA' → TwoFactorManageModal mode 'disable'", () => {
    render(<SecuritySection />, { wrapper });

    fireEvent.press(screen.getByTestId("security-disable-2fa"));

    expect(mockManageVisible).toHaveBeenCalledWith(true);
    expect(mockManageMode).toHaveBeenCalledWith("disable");
  });

  it("fermeture de TwoFactorManageModal via onClose → état resetté (re-tap 'désactiver' rouvre en disable)", () => {
    render(<SecuritySection />, { wrapper });

    // Ouvrir en mode disable
    fireEvent.press(screen.getByTestId("security-disable-2fa"));
    expect(mockManageVisible).toHaveBeenLastCalledWith(true);
    expect(mockManageMode).toHaveBeenLastCalledWith("disable");

    // Fermer
    fireEvent.press(screen.getByTestId("mock-manage-close"));
    expect(mockManageVisible).toHaveBeenLastCalledWith(false);

    // Re-tap statut : doit rouvrir en mode regenerate
    fireEvent.press(screen.getByTestId("security-2fa-status"));
    expect(mockManageVisible).toHaveBeenLastCalledWith(true);
    expect(mockManageMode).toHaveBeenLastCalledWith("regenerate");
  });

  it("tap 'Changer le mot de passe' → ChangePasswordModal visible, TwoFactorManageModal pas ouverte", () => {
    render(<SecuritySection />, { wrapper });

    fireEvent.press(screen.getByTestId("security-change-password"));

    expect(mockChangePasswordVisible).toHaveBeenCalledWith(true);
    // La modale manage reste fermée
    expect(mockManageVisible).not.toHaveBeenCalledWith(true);
  });
});
