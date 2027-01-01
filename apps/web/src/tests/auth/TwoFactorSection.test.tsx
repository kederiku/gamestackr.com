/**
 * Tests du bloc 2FA de la section sécurité — états activé / désactivé,
 * désactivation et régénération des codes de secours.
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TwoFactorSection } from "@/auth/TwoFactorSection";
import { mockApiError, withQueryClient } from "../utils";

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
    await user.clear(screen.getByLabelText("Mot de passe"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("oublie l'erreur de limitation après fermeture du dialogue", async () => {
    const user = userEvent.setup();
    mockApiError("post", "/v1/auth/2fa/disable/", 429);
    render(withQueryClient(<TwoFactorSection enabled />));
    const open = screen.getByRole("button", { name: /désactiver la 2fa/i });
    await user.click(open);
    await user.type(screen.getByLabelText("Mot de passe"), "goodpass");
    await user.type(screen.getByLabelText("Code de vérification"), "123456");
    await user.click(screen.getByRole("button", { name: "Désactiver" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/trop de tentatives/i);
    await user.click(screen.getByRole("button", { name: "Annuler" }));
    await user.click(open);
    expect(screen.queryByRole("alert")).toBeNull();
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
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new Error("denied"));
    await user.click(screen.getByRole("button", { name: "Copier les codes" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/copie impossible/i);
    expect(screen.getByRole("button", { name: /télécharger/i })).toBeEnabled();
  });
});
