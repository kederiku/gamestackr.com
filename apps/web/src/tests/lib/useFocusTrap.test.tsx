/**
 * Tests du hook `useFocusTrap` — focus initial, piège Tab cyclique, Escape,
 * restauration du focus au déclencheur (WCAG 2.1.2 / 2.4.3).
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type RefObject, useRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { DialogSurface } from "@/components/DialogSurface";
import { useFocusTrap } from "@/lib/useFocusTrap";

interface DialogProps {
  onEscape?: () => void;
  initialFocus?: RefObject<HTMLElement | null>;
}

/** Modale minimale qui adopte le hook — 3 boutons focusables. */
function Dialog({ onEscape, initialFocus }: DialogProps) {
  const ref = useFocusTrap<HTMLDivElement>({ onEscape, initialFocus });
  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label="Test">
      <button type="button">Premier</button>
      <button type="button">Milieu</button>
      <button type="button">Dernier</button>
    </div>
  );
}

/** Harness : un trigger externe ouvre la modale, pour tester la restauration. */
function Harness({ withInitialFocus = false }: { withInitialFocus?: boolean }) {
  const [open, setOpen] = useState(false);
  const middleRef = useRef<HTMLElement | null>(null);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Ouvrir
      </button>
      {open ? (
        withInitialFocus ? (
          <DialogWithInitial onClose={() => setOpen(false)} targetRef={middleRef} />
        ) : (
          <Dialog onEscape={() => setOpen(false)} />
        )
      ) : null}
    </>
  );
}

function DialogWithInitial({
  onClose,
  targetRef,
}: {
  onClose: () => void;
  targetRef: RefObject<HTMLElement | null>;
}) {
  const ref = useFocusTrap<HTMLDivElement>({ onEscape: onClose, initialFocus: targetRef });
  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label="Test">
      <button type="button">Premier</button>
      <button type="button" ref={targetRef as RefObject<HTMLButtonElement>}>
        Milieu
      </button>
      <button type="button">Dernier</button>
    </div>
  );
}

describe("useFocusTrap", () => {
  it("laisse un contrôle interne traiter Échap avant de fermer le dialogue", async () => {
    const user = userEvent.setup();
    const dismiss = vi.fn();
    render(
      <DialogSurface titleId="titre" onDismiss={dismiss}>
        <h2 id="titre">Recherche</h2>
        <input
          aria-label="Filtre"
          onKeyDown={(event) => {
            if (event.key === "Escape") event.preventDefault();
          }}
        />
        <button type="button">Action</button>
      </DialogSurface>,
    );
    await user.keyboard("{Escape}");
    expect(dismiss).not.toHaveBeenCalled();
    await user.tab();
    await user.keyboard("{Escape}");
    expect(dismiss).toHaveBeenCalledOnce();
  });

  it("retient le focus dans le dernier dialogue ouvert et rend la main au précédent", async () => {
    const user = userEvent.setup();
    const dismiss = vi.fn();
    render(<Dialog onEscape={dismiss} />);
    const middle = screen.getByRole("button", { name: "Milieu" });
    middle.focus();
    const nestedDismiss = vi.fn();
    const nested = render(
      <DialogSurface titleId="titre" onDismiss={nestedDismiss}>
        <h2 id="titre">Confirmation</h2>
        <button type="button">Annuler</button>
      </DialogSurface>,
    );
    middle.focus();
    expect(screen.getByRole("button", { name: "Annuler" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(nestedDismiss).toHaveBeenCalledOnce();
    expect(dismiss).not.toHaveBeenCalled();
    nested.unmount();
    expect(middle).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(dismiss).toHaveBeenCalledOnce();
  });

  it("garde Tab et Échap dans le dialogue même après la perte du focus", async () => {
    const user = userEvent.setup();
    const dismiss = vi.fn();
    render(<button type="button">Derrière</button>);
    render(<Dialog onEscape={dismiss} />);
    const first = screen.getByRole("button", { name: "Premier" });
    first.blur();
    await user.tab();
    expect(first).toHaveFocus();
    first.blur();
    await user.keyboard("{Escape}");
    expect(dismiss).toHaveBeenCalledOnce();
  });

  it("ignore les contrôles masqués ou retirés de la tabulation aux deux extrémités", async () => {
    const user = userEvent.setup();
    render(
      <DialogSurface titleId="titre" onDismiss={vi.fn()}>
        <h2 id="titre">Confirmation</h2>
        <div style={{ display: "none" }}>
          <button type="button">Masqué</button>
        </div>
        <button type="button">Début</button>
        <button type="button">Fin</button>
        <button type="button" tabIndex={-2}>
          Hors cycle
        </button>
      </DialogSurface>,
    );
    expect(screen.getByRole("button", { name: "Début" })).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Fin" })).toHaveFocus();
  });

  it("ne ramène pas le focus au début après une navigation clavier dès l'ouverture", () => {
    vi.useFakeTimers();
    try {
      render(<Dialog />);
      const last = screen.getByRole("button", { name: "Dernier" });
      const first = screen.getByRole("button", { name: "Premier" });
      first.focus();
      fireEvent.keyDown(first, { key: "Tab", shiftKey: true });
      expect(last).toHaveFocus();
      vi.runOnlyPendingTimers();
      expect(last).toHaveFocus();
    } finally {
      vi.useRealTimers();
    }
  });

  it("place le focus initial sur le 1er focusable du conteneur", async () => {
    render(<Dialog />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Premier" })).toHaveFocus());
  });

  it("place le focus initial sur `initialFocus` quand fourni", async () => {
    const user = userEvent.setup();
    render(<Harness withInitialFocus />);
    await user.click(screen.getByRole("button", { name: "Ouvrir" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Milieu" })).toHaveFocus());
  });

  it("piège Tab : depuis le dernier focusable, boucle au premier", async () => {
    const user = userEvent.setup();
    render(<Dialog />);
    const last = screen.getByRole("button", { name: "Dernier" });
    const first = screen.getByRole("button", { name: "Premier" });
    last.focus();
    await user.tab();
    expect(first).toHaveFocus();
  });

  it("piège Shift+Tab : depuis le premier focusable, boucle au dernier", async () => {
    const user = userEvent.setup();
    render(<Dialog />);
    const first = screen.getByRole("button", { name: "Premier" });
    const last = screen.getByRole("button", { name: "Dernier" });
    first.focus();
    await user.tab({ shift: true });
    expect(last).toHaveFocus();
  });

  it("appelle onEscape sur Escape", async () => {
    const user = userEvent.setup();
    const onEscape = vi.fn();
    render(<Dialog onEscape={onEscape} />);
    // Attendre que le focus initial soit posé dans le dialog (sinon Escape
    // sur body ne bubble pas jusqu'au listener du conteneur).
    await waitFor(() => expect(screen.getByRole("button", { name: "Premier" })).toHaveFocus());
    await user.keyboard("{Escape}");
    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it("restaure le focus au déclencheur au démontage", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "Ouvrir" });
    trigger.focus();
    expect(trigger).toHaveFocus();

    await user.click(trigger);
    // Attendre le focus initial dans le dialog.
    await waitFor(() => expect(screen.getByRole("button", { name: "Premier" })).toHaveFocus());

    // Escape ferme la modale → cleanup → focus restauré sur le trigger.
    await user.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});
