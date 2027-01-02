/**
 * Tests du hook `useDismissable` — fermeture sur clic en dehors (mousedown) +
 * Escape, option `escape: false`, option `returnFocus` (WCAG 2.4.3).
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { useDismissable } from "@/lib/useDismissable";

interface HarnessProps {
  open: boolean;
  onDismiss: () => void;
  escape?: boolean;
  returnFocus?: boolean;
}

/** Conteneur ref = trigger + popover (pattern Header/SortMenu/cards). */
function Harness({ open, onDismiss, escape: closeOnEscape, returnFocus }: HarnessProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  useDismissable(ref, open, onDismiss, { escape: closeOnEscape, returnFocus });
  return (
    <div>
      <button type="button">Dehors</button>
      <div ref={ref}>
        <button type="button">Trigger</button>
        {open ? (
          <div role="menu" aria-label="Test">
            <button type="button" role="menuitem">
              Item
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Harness stateful : l'ouverture capture le focus du trigger (returnFocus). */
function StatefulHarness({ returnFocus = false }: { returnFocus?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  useDismissable(ref, open, () => setOpen(false), { returnFocus });
  return (
    <div>
      <button type="button">Dehors</button>
      <div ref={ref}>
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          Trigger
        </button>
        {open ? (
          <div role="menu" aria-label="Test">
            <button type="button" role="menuitem">
              Item
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

describe("useDismissable", () => {
  it("appelle onDismiss sur mousedown en dehors du conteneur", () => {
    const onDismiss = vi.fn();
    render(<Harness open onDismiss={onDismiss} />);
    fireEvent.mouseDown(screen.getByRole("button", { name: "Dehors" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("n'appelle PAS onDismiss sur mousedown dans le conteneur", () => {
    const onDismiss = vi.fn();
    render(<Harness open onDismiss={onDismiss} />);
    fireEvent.mouseDown(screen.getByRole("button", { name: "Trigger" }));
    fireEvent.mouseDown(screen.getByRole("menuitem", { name: "Item" }));
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("appelle onDismiss sur Escape (défaut)", async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(<Harness open onDismiss={onDismiss} />);
    await user.keyboard("{Escape}");
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("ignore Échap pendant la composition et après traitement par un contrôle interne", () => {
    const onDismiss = vi.fn();
    render(<Harness open onDismiss={onDismiss} />);
    const item = screen.getByRole("menuitem");
    fireEvent.keyDown(item, { key: "Escape", isComposing: true });
    item.addEventListener("keydown", (event) => event.preventDefault(), { once: true });
    fireEvent.keyDown(item, { key: "Escape" });
    expect(onDismiss).not.toHaveBeenCalled();
    expect(fireEvent.keyDown(item, { key: "Escape" })).toBe(false);
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it("ignore Escape quand `escape: false`", async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(<Harness open onDismiss={onDismiss} escape={false} />);
    await user.keyboard("{Escape}");
    expect(onDismiss).not.toHaveBeenCalled();
    // Le clic en dehors reste actif.
    fireEvent.mouseDown(screen.getByRole("button", { name: "Dehors" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("est inactif quand open=false (aucun listener)", async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(<Harness open={false} onDismiss={onDismiss} />);
    fireEvent.mouseDown(screen.getByRole("button", { name: "Dehors" }));
    await user.keyboard("{Escape}");
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("returnFocus : restaure le focus au déclencheur à la fermeture", async () => {
    const user = userEvent.setup();
    render(<StatefulHarness returnFocus />);
    const trigger = screen.getByRole("button", { name: "Trigger" });
    // Ouvre via le trigger (focus dessus au moment de l'ouverture).
    await user.click(trigger);
    expect(screen.getByRole("menu", { name: "Test" })).toBeInTheDocument();
    // Déplace le focus dans le menu, puis ferme via Escape.
    screen.getByRole("menuitem", { name: "Item" }).focus();
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("menu", { name: "Test" })).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("sans returnFocus : ne déplace pas le focus à la fermeture", async () => {
    const user = userEvent.setup();
    render(<StatefulHarness />);
    const trigger = screen.getByRole("button", { name: "Trigger" });
    await user.click(trigger);
    const item = screen.getByRole("menuitem", { name: "Item" });
    item.focus();
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("menu", { name: "Test" })).not.toBeInTheDocument(),
    );
    // Le focus n'est PAS re-routé vers le trigger (l'item démonté → body).
    expect(trigger).not.toHaveFocus();
  });
});
