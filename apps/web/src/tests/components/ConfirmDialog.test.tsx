/**
 * Tests du ConfirmDialog réutilisable — interactions + a11y (ESC, backdrop,
 * focus initial, désactivation).
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "@/components/ConfirmDialog";

function setup(overrides = {}) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(
    <ConfirmDialog
      title="Supprimer ?"
      description="Action irréversible."
      confirmLabel="Supprimer"
      onConfirm={onConfirm}
      onCancel={onCancel}
      {...overrides}
    />,
  );
  return { onConfirm, onCancel };
}

describe("ConfirmDialog", () => {
  it("place le focus initial sur Annuler", async () => {
    setup();
    await waitFor(() => expect(screen.getByRole("button", { name: /annuler/i })).toHaveFocus());
  });

  it("isole le dialogue du défilement du document, même si la page contient un parent transformé", () => {
    const initial = document.body.style.overflow;
    const { unmount } = render(
      <div style={{ transform: "scale(1)" }}>
        <ConfirmDialog
          title="Test"
          confirmLabel="Confirmer"
          onConfirm={vi.fn()}
          onCancel={vi.fn()}
        />
      </div>,
    );
    expect(screen.getByRole("dialog").parentElement).toBe(document.body);
    expect(document.body.style.overflow).toBe("hidden");
    unmount();
    expect(document.body.style.overflow).toBe(initial);
  });

  it("ferme sur Échap", async () => {
    const user = userEvent.setup();
    const { onCancel } = setup();
    // Attendre le focus initial dans la modale : Escape doit bubbler depuis un
    // élément interne jusqu'au listener du conteneur (useFocusTrap).
    await waitFor(() => expect(screen.getByRole("button", { name: /annuler/i })).toHaveFocus());
    await user.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("ferme au clic sur le backdrop", async () => {
    const user = userEvent.setup();
    const { onCancel } = setup();
    // Le backdrop est un div non focusable (aria-hidden) couvrant tout l'écran :
    // on le récupère via le wrapper dialog, c'est son premier enfant direct.
    const dialog = screen.getByRole("dialog");
    const backdrop = dialog.firstElementChild as HTMLElement;
    await user.click(backdrop);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("le backdrop n'est pas dans le focus-trap (pas de fermeture accidentelle au clavier)", async () => {
    const user = userEvent.setup();
    setup();
    // Le backdrop ne doit pas être focusable : ni <button>, et caché aux AT.
    const dialog = screen.getByRole("dialog");
    const backdrop = dialog.firstElementChild as HTMLElement;
    expect(backdrop.tagName).toBe("DIV");
    expect(backdrop).toHaveAttribute("aria-hidden", "true");

    // Attendre le focus initial dans la modale avant de cycler.
    await waitFor(() => expect(screen.getByRole("button", { name: /annuler/i })).toHaveFocus());

    // On cycle le focus-trap (Tab x3 dépasse les 2 boutons d'action) : le
    // focus boucle entre Annuler / Supprimer et ne se pose jamais sur le
    // backdrop, donc un Espace/Entrée ne peut pas fermer la modale par erreur.
    await user.tab();
    await user.tab();
    await user.tab();
    expect(document.activeElement).not.toBe(backdrop);
    const actionButtons = screen.getAllByRole("button");
    expect(actionButtons).toContain(document.activeElement);
  });

  it("déclenche onConfirm au clic sur le bouton de confirmation", async () => {
    const user = userEvent.setup();
    const { onConfirm } = setup();
    await user.click(screen.getByRole("button", { name: /supprimer/i }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("désactive la confirmation quand confirmDisabled", () => {
    setup({ confirmDisabled: true });
    expect(screen.getByRole("button", { name: /supprimer/i })).toBeDisabled();
  });

  it("retient le focus pendant le traitement quand les deux actions deviennent indisponibles", async () => {
    const user = userEvent.setup();
    const props = {
      title: "Test",
      confirmLabel: "Confirmer",
      onConfirm: vi.fn(),
      onCancel: vi.fn(),
    };
    render(<button type="button">Derrière</button>);
    const { rerender } = render(<ConfirmDialog {...props} />);
    await user.tab();
    expect(screen.getByRole("button", { name: "Confirmer" })).toHaveFocus();
    rerender(<ConfirmDialog {...props} isPending />);
    await user.tab();
    expect(screen.getByRole("dialog")).toHaveFocus();
    rerender(<ConfirmDialog {...props} />);
    await user.tab();
    expect(screen.getByRole("button", { name: "Annuler" })).toHaveFocus();
  });

  it("désactive les deux boutons pendant isPending", () => {
    setup({ isPending: true });
    expect(screen.getByRole("button", { name: /annuler/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /supprimer/i })).toBeDisabled();
  });

  it("est une modale (role=dialog, aria-modal)", () => {
    setup();
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
  });
});
