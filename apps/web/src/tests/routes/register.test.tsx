/**
 * Tests de l'inscription publique — gate consentement, double opt-in, et
 * affichage des erreurs PAR CHAMP avec anti-énumération de l'e-mail.
 */

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RegisterRoute from "@/routes/register";
import VerifierEmailRoute from "@/routes/verifier-email";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

// On mocke `sonner` pour vérifier ce qui est (ou n'est pas) toasté.
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

describe("RegisterRoute", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Pas connecté → le formulaire s'affiche (sinon <Navigate />).
    server.use(http.get("*/v1/me/", () => HttpResponse.json(null, { status: 401 })));
  });

  /**
   * Remplit le formulaire d'inscription via les labels accessibles.
   * On évite volontairement getAllByRole/querySelectorAll par position
   * (fragiles à un réordonnancement du formulaire).
   */
  async function fillForm(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText(/nom d'utilisateur/i), "newuser");
    await user.type(screen.getByLabelText(/adresse e-mail/i), "new@example.com");
    // Deux champs mot de passe : "Mot de passe" et "Confirmer le mot de passe".
    // On cible le premier avec une regex exacte, le second avec "confirmer".
    await user.type(screen.getByLabelText(/^mot de passe$/i), "Str0ngPassw0rd!");
    await user.type(screen.getByLabelText(/confirmer le mot de passe/i), "Str0ngPassw0rd!");
  }

  async function submitWithBackendError(body: object, status = 400) {
    const user = userEvent.setup();
    server.use(http.post("*/v1/auth/register/", () => HttpResponse.json(body, { status })));
    renderRoute([{ path: "/register", Component: RegisterRoute }], {
      initialEntries: ["/register"],
    });
    await fillForm(user);
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /créer mon compte/i }));
    return user;
  }

  it("révèle uniquement la confirmation et conserve son erreur de saisie", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/register", Component: RegisterRoute }], {
      initialEntries: ["/register"],
    });
    const password = screen.getByLabelText("Mot de passe");
    const confirm = screen.getByLabelText("Confirmer le mot de passe");
    await user.type(password, "Password1!");
    await user.type(confirm, "Password2!");
    await user.click(screen.getByRole("button", { name: "Afficher la confirmation" }));
    expect(password).toHaveAttribute("type", "password");
    expect(confirm).toHaveAttribute("type", "text");
    expect(confirm).toHaveAttribute("autocomplete", "new-password");
    expect(confirm).toHaveAccessibleDescription("Les mots de passe ne correspondent pas.");
    expect(confirm).toHaveFocus();
  });

  it("affiche role=alert sur l'erreur mismatch de mot de passe", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/register", Component: RegisterRoute }], {
      initialEntries: ["/register"],
    });
    await user.type(screen.getByLabelText(/^mot de passe$/i), "Password1!");
    await user.type(screen.getByLabelText(/confirmer le mot de passe/i), "Different1!");
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByRole("alert")).toHaveTextContent(/ne correspondent pas/i);
  });

  it("le checkbox CGU a aria-required='true'", () => {
    renderRoute([{ path: "/register", Component: RegisterRoute }], {
      initialEntries: ["/register"],
    });
    expect(screen.getByRole("checkbox")).toHaveAttribute("aria-required", "true");
  });

  it("désactive le bouton tant que la case CGU/confidentialité n'est pas cochée", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/register", Component: RegisterRoute }], {
      initialEntries: ["/register"],
    });
    await fillForm(user);
    expect(screen.getByRole("button", { name: /créer mon compte/i })).toBeDisabled();
    await user.click(screen.getByRole("checkbox"));
    expect(screen.getByRole("button", { name: /créer mon compte/i })).toBeEnabled();
  });

  it("crée le compte sans ouvrir de session (double opt-in par code)", async () => {
    const user = userEvent.setup();
    let registered = false;
    server.use(
      http.post("*/v1/auth/register/", () => {
        registered = true;
        // Réponse générique réelle (anti-énumération) : 200 + { detail }.
        return HttpResponse.json({ detail: "Si ces informations sont valides…" }, { status: 200 });
      }),
    );
    const { queryClient } = renderRoute(
      [
        { path: "/register", Component: RegisterRoute },
        { path: "/verifier-email", Component: VerifierEmailRoute },
      ],
      { initialEntries: ["/register"] },
    );
    expect(screen.getByText("Étape 1 sur 2")).toBeVisible();
    await fillForm(user);
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /créer mon compte/i }));

    expect(await screen.findByRole("heading", { name: "Vérifie ton e-mail" })).toBeInTheDocument();
    expect(screen.getByText("Étape 2 sur 2")).toBeVisible();
    expect(screen.getByDisplayValue("new@example.com")).toBeInTheDocument();
    expect(screen.getByLabelText("Code de vérification")).toHaveFocus();
    expect(registered).toBe(true);
    expect(queryClient.getQueryData(["me"])).toBeFalsy();
  });

  it("affiche l'erreur username backend sous le champ (utile, non sensible)", async () => {
    await submitWithBackendError({ username: ["Ce nom d'utilisateur est déjà pris."] });
    expect(await screen.findByText(/déjà pris/i)).toBeInTheDocument();
    // Erreur par champ → pas de toast global.
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("affiche l'erreur de mot de passe (non_field_errors) sous le champ", async () => {
    await submitWithBackendError({ non_field_errors: ["Ce mot de passe est trop courant."] });
    expect(await screen.findByText(/trop courant/i)).toBeInTheDocument();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("n'expose JAMAIS le message backend d'e-mail déjà utilisé (anti-énumération)", async () => {
    // Défense en profondeur : même si le backend renvoyait un message indiscret,
    // le formulaire affiche un message FIXE et ne l'écho jamais.
    await submitWithBackendError({ email: ["Un compte existe déjà avec cet e-mail."] });
    expect(await screen.findByText(/adresse e-mail invalide/i)).toBeInTheDocument();
    expect(screen.queryByText(/existe déjà|déjà utilis/i)).toBeNull();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("ne retire que les erreurs des champs corrigés", async () => {
    const user = await submitWithBackendError({
      username: ["Ce nom est déjà pris."],
      non_field_errors: ["Ce mot de passe est trop courant."],
    });
    await screen.findByText(/déjà pris/i);
    await user.type(screen.getByLabelText("Nom d'utilisateur"), "2");
    expect(screen.queryByText(/déjà pris/i)).toBeNull();
    expect(screen.getByLabelText("Mot de passe")).toHaveAccessibleDescription(/trop courant/i);
  });

  it("invite à réessayer après une panne sans invalider la saisie", async () => {
    await submitWithBackendError({ detail: "server error" }, 503);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/réessaie/i);
    expect(alert).not.toHaveTextContent(/vérifie tes informations|server error/i);
    expect(screen.getByLabelText("Adresse e-mail")).toHaveValue("new@example.com");
    expect(screen.getByRole("checkbox")).toBeChecked();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("annonce une seule fois la limitation des tentatives (429)", async () => {
    await submitWithBackendError({ detail: "Request was throttled." }, 429);
    const alert = await screen.findByText(/trop de tentatives/i);
    expect(alert).toBeInTheDocument();
    expect(alert).not.toHaveTextContent(/throttled/i);
    expect(toast.error).not.toHaveBeenCalled();
  });
});
