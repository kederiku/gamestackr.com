/**
 * Tests de la modale d'activation 2FA — QR + secret, confirmation par code,
 * affichage unique des codes de secours.
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TwoFactorSetupDialog } from "@/auth/TwoFactorSetupDialog";
import { withQueryClient } from "../../utils";

function setup() {
  const onClose = vi.fn();
  const utils = render(withQueryClient(<TwoFactorSetupDialog onClose={onClose} />));
  return { onClose, ...utils };
}

describe("TwoFactorSetupDialog", () => {
  it("est une modale a11y (role=dialog, aria-modal)", async () => {
    setup();
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
  });

  it("affiche le QR (img) et le secret en clair après le setup", async () => {
    setup();
    const qr = await screen.findByRole("img", { name: /qr code/i });
    // qr_png est un data-URL servi par le backend (aucune lib front).
    expect(qr).toHaveAttribute("src", expect.stringMatching(/^data:image\/png;base64,/));
    expect(screen.getByText("JBSWY3DPEHPK3PXP")).toBeInTheDocument();
  });

  /** Attend le setup (QR affiché) puis le settle du focus-trap avant de taper —
   *  sinon le focus initial vole un keystroke et tronque le code saisi. */
  async function waitForReady() {
    await screen.findByRole("img", { name: /qr code/i });
    const dialog = screen.getByRole("dialog");
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
  }

  it("confirme le code et affiche les codes de secours UNE fois", async () => {
    const user = userEvent.setup();
    setup();
    await waitForReady();

    await user.type(screen.getByPlaceholderText("123456"), "123456");
    await user.click(screen.getByRole("button", { name: /^activer$/i }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /codes de secours/i })).toBeInTheDocument(),
    );
    expect(screen.getByText("aaaa-1111")).toBeInTheDocument();
    expect(screen.getByText(/ne seront plus affichés/i)).toBeInTheDocument();
  });

  it("affiche une erreur si le code de confirmation est invalide", async () => {
    const user = userEvent.setup();
    setup();
    await waitForReady();

    await user.type(screen.getByPlaceholderText("123456"), "000000");
    await user.click(screen.getByRole("button", { name: /^activer$/i }));

    await waitFor(() => expect(screen.getByText(/code invalide/i)).toBeInTheDocument());
    expect(screen.queryByRole("heading", { name: /codes de secours/i })).not.toBeInTheDocument();
  });
});
