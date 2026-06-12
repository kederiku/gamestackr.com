/**
 * Tests ViewModeToggle (browse mobile) — segmented control grille/liste.
 *
 * Couvre le contrat du composant (onChange + état sélectionné a11y) et le
 * câblage avec useDisplayPrefsStore (préférence persistée — la persistance
 * AsyncStorage elle-même est couverte par display-prefs-store.test.ts).
 */

import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { ViewModeToggle } from "@/components/browse/ViewModeToggle";
import { useDisplayPrefsStore } from "@/prefs/store";

const GRID_LABEL = "Affichage en grille";
const LIST_LABEL = "Affichage en liste";

/** Harness branché sur le vrai store (même câblage que browse.tsx). */
function StoreBoundToggle() {
  const mode = useDisplayPrefsStore((s) => s.browseViewMode);
  const setMode = useDisplayPrefsStore((s) => s.setBrowseViewMode);
  return <ViewModeToggle mode={mode} onChange={setMode} />;
}

beforeEach(() => {
  useDisplayPrefsStore.setState({ browseViewMode: "grid" });
});

describe("ViewModeToggle", () => {
  it("rend les deux modes avec l'état sélectionné porté en a11y", () => {
    render(<ViewModeToggle mode="grid" onChange={jest.fn()} />);
    expect(screen.getByLabelText(GRID_LABEL).props.accessibilityState?.selected).toBe(true);
    expect(screen.getByLabelText(LIST_LABEL).props.accessibilityState?.selected).toBe(false);
  });

  it("press sur le mode inactif → onChange avec le nouveau mode", () => {
    const onChange = jest.fn();
    render(<ViewModeToggle mode="grid" onChange={onChange} />);
    fireEvent.press(screen.getByLabelText(LIST_LABEL));
    expect(onChange).toHaveBeenCalledWith("list");
  });

  it("press sur le mode déjà actif → onChange NON appelé (no-op)", () => {
    const onChange = jest.fn();
    render(<ViewModeToggle mode="grid" onChange={onChange} />);
    fireEvent.press(screen.getByLabelText(GRID_LABEL));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("branché sur useDisplayPrefsStore → le toggle persiste la préférence", async () => {
    render(<StoreBoundToggle />);
    await act(async () => {
      fireEvent.press(screen.getByLabelText(LIST_LABEL));
    });
    expect(useDisplayPrefsStore.getState().browseViewMode).toBe("list");
    // L'UI reflète la nouvelle sélection (round-trip store → props).
    expect(screen.getByLabelText(LIST_LABEL).props.accessibilityState?.selected).toBe(true);
    expect(screen.getByLabelText(GRID_LABEL).props.accessibilityState?.selected).toBe(false);
  });
});
