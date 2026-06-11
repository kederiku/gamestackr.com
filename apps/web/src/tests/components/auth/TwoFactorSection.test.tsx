/**
 * Tests du bloc 2FA de la section sécurité — états activé / désactivé,
 * désactivation et régénération des codes de secours.
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { TwoFactorSection } from "@/auth/TwoFactorSection";
import { withQueryClient } from "../../utils";

describe("TwoFactorSection — désactivée", () => {
  it("propose d'activer la 2FA et ouvre la modale de setup", async () => {
    const user = userEvent.setup();
    render(withQueryClient(<TwoFactorSection enabled={false} />));

    await user.click(screen.getByRole("button", { name: /activer la 2fa/i }));

    // La modale de setup s'ouvre (role=dialog portalé).
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });
});

describe("TwoFactorSection — activée", () => {
  it("indique l'état actif et expose désactiver + régénérer", () => {
    render(withQueryClient(<TwoFactorSection enabled />));
    expect(screen.getByText(/double authentification est active/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /désactiver la 2fa/i })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /régénérer les codes de secours/i }),
    ).toBeInTheDocument();
  });

  it("désactive la 2FA via mot de passe + code (happy path → modale fermée)", async () => {
    // Le succès notifie via toast (hors DOM en test isolé) puis ferme la modale.
    // On assert sur l'effet observable : la modale disparaît.
    const user = userEvent.setup();
    render(withQueryClient(<TwoFactorSection enabled />));

    await user.click(screen.getByRole("button", { name: /désactiver la 2fa/i }));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));

    await user.type(screen.getByLabelText(/mot de passe/i), "goodpass");
    await user.type(screen.getByLabelText(/code de vérification/i), "123456");
    await user.click(screen.getByRole("button", { name: /^désactiver$/i }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("affiche une erreur si la réauthentification de désactivation échoue", async () => {
    const user = userEvent.setup();
    render(withQueryClient(<TwoFactorSection enabled />));

    await user.click(screen.getByRole("button", { name: /désactiver la 2fa/i }));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));

    await user.type(screen.getByLabelText(/mot de passe/i), "wrong");
    await user.type(screen.getByLabelText(/code de vérification/i), "123456");
    await user.click(screen.getByRole("button", { name: /^désactiver$/i }));

    await waitFor(() => expect(screen.getByText(/vérification échouée/i)).toBeInTheDocument());
  });

  it("régénère les codes de secours et les affiche", async () => {
    const user = userEvent.setup();
    render(withQueryClient(<TwoFactorSection enabled />));

    await user.click(screen.getByRole("button", { name: /régénérer les codes de secours/i }));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));

    await user.type(screen.getByLabelText(/mot de passe/i), "goodpass");
    await user.type(screen.getByLabelText(/code de vérification/i), "123456");
    await user.click(screen.getByRole("button", { name: /^régénérer$/i }));

    await waitFor(() => expect(screen.getByText("dddd-4444")).toBeInTheDocument());
  });
});
