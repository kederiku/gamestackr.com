/**
 * Tests de la modale d'activation 2FA — QR + secret, confirmation par code,
 * affichage unique des codes de secours.
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";
import { TwoFactorSetupDialog } from "@/auth/TwoFactorSetupDialog";
import { server } from "../../msw/server";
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

  it("confirme avec code + mot de passe et affiche les codes de secours UNE fois", async () => {
    const user = userEvent.setup();
    // Capture le payload envoyé au backend : la confirmation 2FA doit
    // désormais inclure le mot de passe (réauthentification anti-verrouillage).
    let confirmPayload: { code?: string; password?: string } | null = null;
    server.use(
      http.post("*/v1/auth/2fa/confirm/", async ({ request }) => {
        confirmPayload = (await request.json()) as { code: string; password: string };
        return HttpResponse.json({ recovery_codes: ["aaaa-1111", "bbbb-2222", "cccc-3333"] });
      }),
    );
    setup();
    await waitForReady();

    await user.type(screen.getByPlaceholderText("123456"), "123456");
    await user.type(screen.getByLabelText(/mot de passe/i), "hunter2");
    await user.click(screen.getByRole("button", { name: /^activer$/i }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /codes de secours/i })).toBeInTheDocument(),
    );
    expect(confirmPayload).toEqual({ code: "123456", password: "hunter2" });
    expect(screen.getByText("aaaa-1111")).toBeInTheDocument();
    expect(screen.getByText(/ne seront plus affichés/i)).toBeInTheDocument();
  });

  it("ne soumet pas tant que le mot de passe est vide (bouton désactivé)", async () => {
    const user = userEvent.setup();
    setup();
    await waitForReady();

    await user.type(screen.getByPlaceholderText("123456"), "123456");
    // Code valide mais mot de passe vide → activation impossible.
    expect(screen.getByRole("button", { name: /^activer$/i })).toBeDisabled();
  });

  it("affiche une erreur si le mot de passe est incorrect", async () => {
    const user = userEvent.setup();
    setup();
    await waitForReady();

    await user.type(screen.getByPlaceholderText("123456"), "123456");
    // Le handler MSW renvoie 400 pour le mot de passe `wrong`.
    await user.type(screen.getByLabelText(/mot de passe/i), "wrong");
    await user.click(screen.getByRole("button", { name: /^activer$/i }));

    await waitFor(() =>
      expect(screen.getByText(/code ou mot de passe invalide/i)).toBeInTheDocument(),
    );
    expect(screen.queryByRole("heading", { name: /codes de secours/i })).not.toBeInTheDocument();
  });

  it("affiche une erreur si le code de confirmation est invalide", async () => {
    const user = userEvent.setup();
    setup();
    await waitForReady();

    await user.type(screen.getByPlaceholderText("123456"), "000000");
    await user.type(screen.getByLabelText(/mot de passe/i), "hunter2");
    await user.click(screen.getByRole("button", { name: /^activer$/i }));

    await waitFor(() =>
      expect(screen.getByText(/code ou mot de passe invalide/i)).toBeInTheDocument(),
    );
    expect(screen.queryByRole("heading", { name: /codes de secours/i })).not.toBeInTheDocument();
  });
});
