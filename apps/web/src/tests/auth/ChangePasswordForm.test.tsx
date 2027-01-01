/**
 * Tests du formulaire de changement de mot de passe (compte connecté).
 *
 * Les erreurs restent dans le formulaire. Le succès notifie et vide les champs.
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ChangePasswordForm } from "@/auth/ChangePasswordForm";
import { notify } from "@/lib/toast";
import { mockApiError, withQueryClient } from "../utils";

vi.mock("@/lib/toast", () => ({
  notify: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

function setup() {
  return render(withQueryClient(<ChangePasswordForm />));
}

describe("ChangePasswordForm", () => {
  it("change le mot de passe, notifie le succès et réinitialise les champs", async () => {
    const user = userEvent.setup();
    setup();

    const current = screen.getByLabelText(/mot de passe actuel/i) as HTMLInputElement;
    const next = screen.getByLabelText(/^nouveau mot de passe$/i) as HTMLInputElement;
    const confirm = screen.getByLabelText(/confirmer le nouveau mot de passe/i) as HTMLInputElement;

    await user.type(current, "oldpass");
    await user.type(next, "Sup3rStr0ng!");
    await user.type(confirm, "Sup3rStr0ng!");
    await user.click(screen.getByRole("button", { name: /changer le mot de passe/i }));

    await waitFor(() => expect(notify.success).toHaveBeenCalled());
    // Champs réinitialisés au succès.
    expect(current.value).toBe("");
    expect(next.value).toBe("");
    expect(confirm.value).toBe("");
  });

  it("désactive le bouton si la confirmation ne correspond pas", async () => {
    const user = userEvent.setup();
    setup();

    await user.type(screen.getByLabelText(/mot de passe actuel/i), "oldpass");
    await user.type(screen.getByLabelText(/^nouveau mot de passe$/i), "Sup3rStr0ng!");
    await user.type(screen.getByLabelText(/confirmer le nouveau mot de passe/i), "different");

    expect(screen.getByText(/ne correspondent pas/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /changer le mot de passe/i })).toBeDisabled();
  });

  it("associe l'erreur au mot de passe actuel sans afficher un second message", async () => {
    const user = userEvent.setup();
    setup();

    await user.type(screen.getByLabelText(/mot de passe actuel/i), "wrong");
    await user.type(screen.getByLabelText(/^nouveau mot de passe$/i), "Sup3rStr0ng!");
    await user.type(screen.getByLabelText(/confirmer le nouveau mot de passe/i), "Sup3rStr0ng!");
    await user.click(screen.getByRole("button", { name: /changer le mot de passe/i }));

    await screen.findByRole("alert");
    const current = screen.getByLabelText("Mot de passe actuel");
    expect(current).toHaveAccessibleDescription(/incorrect/i);
    expect(screen.getByLabelText("Nouveau mot de passe")).toBeValid();
    expect(notify.error).not.toHaveBeenCalled();
    await user.clear(current);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("garde les mots de passe après une indisponibilité du serveur", async () => {
    const user = userEvent.setup();
    mockApiError("post", "/v1/auth/password/change/", 503);
    setup();
    await user.type(screen.getByLabelText("Mot de passe actuel"), "secret");
    await user.type(screen.getByLabelText("Nouveau mot de passe"), "Sup3rStr0ng!");
    await user.type(screen.getByLabelText("Confirmer le nouveau mot de passe"), "Sup3rStr0ng!");
    await user.click(screen.getByRole("button", { name: /changer le mot de passe/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/réessaie/i);
    expect(screen.getByLabelText("Mot de passe actuel")).toBeValid();
    expect(screen.getByLabelText("Nouveau mot de passe")).toHaveValue("Sup3rStr0ng!");
    expect(screen.getByRole("button", { name: /changer le mot de passe/i })).toBeEnabled();
  });

  it("affiche l'indicateur de robustesse dès la saisie du nouveau mot de passe", async () => {
    const user = userEvent.setup();
    setup();
    await user.type(screen.getByLabelText(/^nouveau mot de passe$/i), "Sup3rStr0ng!");
    expect(screen.getByText(/robustesse\s*:/i)).toBeInTheDocument();
  });
});
