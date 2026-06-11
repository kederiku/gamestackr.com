/**
 * Tests du composant Button (apps/mobile/src/components/Button.tsx).
 *
 * Couvre :
 *   - Affichage du label (état normal)
 *   - État loading : ActivityIndicator visible, label masqué,
 *     accessibilityState {busy: true, disabled: true}
 *   - État disabled explicite : accessibilityState {disabled: true, busy: false}
 *   - Logique d'interaction : onPress appelé en état normal, NON appelé quand
 *     loading=true ou disabled=true (Pressable disabled)
 *
 * Le mock useColors est nécessaire car Button appelle useColors() pour la couleur
 * de l'ActivityIndicator côté variante "secondary".
 */

import { fireEvent, render, screen } from "@testing-library/react-native";
import { Button } from "@/components/Button";

// useColors : retourne la clé `text` utilisée par Button en variante secondary.
jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({ text: "#ffffff" }),
}));

describe("Button", () => {
  // ─── Affichage ────────────────────────────────────────────────────────────

  it("affiche le label fourni", () => {
    render(<Button label="Se connecter" />);
    expect(screen.getByRole("button", { name: "Se connecter" })).toBeTruthy();
  });

  it("affiche un ActivityIndicator quand loading=true", () => {
    render(<Button label="Envoyer" loading />);
    // L'ActivityIndicator est rendu (RNTL l'expose comme 'progressbar' ou via accessibilityState.busy).
    const btn = screen.getByRole("button", { name: "Envoyer" });
    expect(btn.props.accessibilityState.busy).toBe(true);
  });

  it("masque le label Text quand loading=true", () => {
    render(<Button label="X" loading />);
    expect(screen.queryByText("X")).toBeNull();
  });

  // ─── accessibilityState en mode loading ───────────────────────────────────

  it("loading=true → accessibilityState {busy: true, disabled: true}", () => {
    render(<Button label="Charger" loading />);
    const btn = screen.getByRole("button", { name: "Charger" });
    expect(btn.props.accessibilityState).toEqual(
      expect.objectContaining({ busy: true, disabled: true }),
    );
  });

  // ─── accessibilityState avec disabled explicite ───────────────────────────

  it("disabled=true → accessibilityState {disabled: true, busy: false}", () => {
    render(<Button label="Valider" disabled />);
    const btn = screen.getByRole("button", { name: "Valider" });
    expect(btn.props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: true, busy: false }),
    );
  });

  // ─── Interactions ─────────────────────────────────────────────────────────

  it("onPress appelé en état normal", () => {
    const onPress = jest.fn();
    render(<Button label="Action" onPress={onPress} />);
    fireEvent.press(screen.getByRole("button", { name: "Action" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("onPress NON appelé quand loading=true (Pressable disabled)", () => {
    const onPress = jest.fn();
    render(<Button label="Chargement" loading onPress={onPress} />);
    fireEvent.press(screen.getByRole("button", { name: "Chargement" }));
    expect(onPress).not.toHaveBeenCalled();
  });

  it("onPress NON appelé quand disabled=true", () => {
    const onPress = jest.fn();
    render(<Button label="Désactivé" disabled onPress={onPress} />);
    fireEvent.press(screen.getByRole("button", { name: "Désactivé" }));
    expect(onPress).not.toHaveBeenCalled();
  });
});
