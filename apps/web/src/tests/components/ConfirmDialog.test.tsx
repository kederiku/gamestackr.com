/**
 * Tests du ConfirmDialog réutilisable — interactions + a11y (ESC, backdrop,
 * focus initial, désactivation).
 */

import { render, screen } from "@testing-library/react";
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
  it("place le focus initial sur Annuler", () => {
    setup();
    expect(screen.getByRole("button", { name: /annuler/i })).toHaveFocus();
  });

  it("ferme sur Échap", async () => {
    const user = userEvent.setup();
    const { onCancel } = setup();
    await user.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("ferme au clic sur le backdrop", async () => {
    const user = userEvent.setup();
    const { onCancel } = setup();
    await user.click(screen.getByRole("button", { name: /fermer/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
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
