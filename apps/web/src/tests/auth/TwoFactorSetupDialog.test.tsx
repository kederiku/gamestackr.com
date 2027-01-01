/**
 * Tests de la modale d'activation 2FA — QR + secret (phase 1), confirmation
 * par code + mot de passe (phase 2), affichage unique des codes de secours
 * (phase 3). Le flux est maintenant en 3 phases distinctes (audit design).
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";
import { TwoFactorSetupDialog } from "@/auth/TwoFactorSetupDialog";
import { server } from "../msw/server";
import { withQueryClient } from "../utils";

function setup() {
  const onClose = vi.fn();
  const utils = render(withQueryClient(<TwoFactorSetupDialog onClose={onClose} />));
  return { onClose, ...utils };
}

/** Attend la phase 1 (QR affiché) et que le focus-trap soit actif. */
async function waitForPhase1() {
  await screen.findByRole("img", { name: /qr code/i });
  const dialog = screen.getByRole("dialog");
  await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
}

/** Avance de la phase 1 (QR) à la phase 2 (confirmation). */
async function advanceToPhase2(user: ReturnType<typeof userEvent.setup>) {
  await waitForPhase1();
  await user.click(screen.getByRole("button", { name: /j'ai scanné, continuer/i }));
  // Phase 2 : le champ code TOTP doit être visible.
  await screen.findByLabelText("Code de vérification");
}

describe("TwoFactorSetupDialog", () => {
  it("permet de quitter la modale au clavier même si le chargement du QR échoue", async () => {
    const user = userEvent.setup();
    server.use(http.post("*/v1/auth/2fa/setup/", () => new HttpResponse(null, { status: 503 })));
    const { onClose } = setup();
    await screen.findByRole("alert");
    expect(screen.getByRole("button", { name: "Annuler" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("est une modale a11y (role=dialog, aria-modal)", async () => {
    setup();
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
  });

  it("affiche le QR (img) et le secret en clair après le setup (phase 1)", async () => {
    setup();
    const qr = await screen.findByRole("img", { name: /qr code/i });
    // qr_png est un data-URL servi par le backend (aucune lib front).
    expect(qr).toHaveAttribute("src", expect.stringMatching(/^data:image\/png;base64,/));
    expect(screen.getByText("JBSWY3DPEHPK3PXP")).toBeInTheDocument();
  });

  it("affiche l'indicateur d'étape 1/3 en phase QR", async () => {
    setup();
    await waitForPhase1();
    expect(screen.getByText(/1 \/ 3/i)).toBeInTheDocument();
  });

  it("passe en phase 2 après 'J'ai scanné, continuer' et affiche 2/3", async () => {
    const user = userEvent.setup();
    setup();
    await advanceToPhase2(user);
    expect(screen.getByText(/2 \/ 3/i)).toBeInTheDocument();
    expect(screen.getByLabelText("Code de vérification")).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Retour" }));
    expect(screen.getByRole("button", { name: "Annuler" })).toHaveFocus();
  });

  it("confirme avec code + mot de passe et affiche les codes de secours (phase 3)", async () => {
    const user = userEvent.setup();
    let confirmPayload: { code?: string; password?: string } | null = null;
    server.use(
      http.post("*/v1/auth/2fa/confirm/", async ({ request }) => {
        confirmPayload = (await request.json()) as { code: string; password: string };
        return HttpResponse.json({ recovery_codes: ["aaaa-1111", "bbbb-2222", "cccc-3333"] });
      }),
    );
    setup();
    await advanceToPhase2(user);

    await user.type(screen.getByLabelText("Code de vérification"), "123456");
    await user.type(screen.getByLabelText(/mot de passe/i), "hunter2");
    await user.click(screen.getByRole("button", { name: /activer la 2fa/i }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /codes de secours/i })).toBeInTheDocument(),
    );
    expect(confirmPayload).toEqual({ code: "123456", password: "hunter2" });
    expect(screen.getByText("aaaa-1111")).toBeInTheDocument();
    // Le message d'avertissement apparaît (peut être présent plusieurs fois
    // entre le heading du dialog et l'encart RecoveryCodesPanel).
    expect(screen.getAllByText(/ne seront plus affichés/i).length).toBeGreaterThan(0);
    // Phase 3 : indicateur 3/3.
    expect(screen.getByText(/3 \/ 3/i)).toBeInTheDocument();
  });

  it("ne soumet pas tant que le mot de passe est vide (bouton désactivé — phase 2)", async () => {
    const user = userEvent.setup();
    setup();
    await advanceToPhase2(user);

    await user.type(screen.getByLabelText("Code de vérification"), "123456");
    // Code valide mais mot de passe vide → activation impossible.
    expect(screen.getByRole("button", { name: /activer la 2fa/i })).toBeDisabled();
  });

  it("affiche une erreur si le mot de passe est incorrect (phase 2)", async () => {
    const user = userEvent.setup();
    setup();
    await advanceToPhase2(user);

    await user.type(screen.getByLabelText("Code de vérification"), "123456");
    // Le handler MSW renvoie 400 pour le mot de passe `wrong`.
    await user.type(screen.getByLabelText(/mot de passe/i), "wrong");
    await user.click(screen.getByRole("button", { name: /activer la 2fa/i }));

    await waitFor(() =>
      expect(screen.getByText(/code ou mot de passe invalide/i)).toBeInTheDocument(),
    );
    expect(screen.queryByRole("heading", { name: /codes de secours/i })).not.toBeInTheDocument();
  });

  it("affiche une erreur si le code de confirmation est invalide (phase 2)", async () => {
    const user = userEvent.setup();
    setup();
    await advanceToPhase2(user);

    await user.type(screen.getByLabelText("Code de vérification"), "000000");
    await user.type(screen.getByLabelText(/mot de passe/i), "hunter2");
    await user.click(screen.getByRole("button", { name: /activer la 2fa/i }));

    await waitFor(() =>
      expect(screen.getByText(/code ou mot de passe invalide/i)).toBeInTheDocument(),
    );
    expect(screen.queryByRole("heading", { name: /codes de secours/i })).not.toBeInTheDocument();
  });
});
