/**
 * Tests de la page de connexion — notice de consentement + capture au login.
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { notify } from "@/lib/toast";
import LoginRoute from "@/routes/login";
import { server } from "../msw/server";
import { fillLoginForm, mockApiError, mockNetworkError, renderRoute } from "../utils";

vi.mock("@/lib/toast", () => ({ notify: { success: vi.fn(), error: vi.fn() } }));

function renderLogin() {
  return renderRoute(
    [
      { path: "/login", Component: LoginRoute },
      { path: "/", element: <h1>Accueil</h1> },
    ],
    { initialEntries: ["/login"] },
  );
}

describe("LoginRoute — consentement", () => {
  beforeEach(() => {
    // Pas connecté → le formulaire s'affiche.
    server.use(http.get("*/v1/me/", () => HttpResponse.json(null, { status: 401 })));
  });

  it("propose un retour à l'accueil et un titre principal dans le cadre de connexion", () => {
    renderLogin();
    const page = within(screen.getByRole("main"));
    expect(page.getByRole("link", { name: /gamestackr.*accueil/i })).toHaveAttribute("href", "/");
    expect(page.getByRole("heading", { name: "Connexion", level: 1 })).toBeVisible();
    expect(page.getByRole("textbox", { name: /nom d'utilisateur/i })).toBeVisible();
  });

  it("affiche la notice de consentement + le lien d'inscription", () => {
    renderLogin();
    expect(screen.getByRole("link", { name: /cgu/i })).toHaveAttribute("href", "/cgu");
    expect(screen.getByRole("link", { name: /politique de confidentialité/i })).toHaveAttribute(
      "href",
      "/confidentialite",
    );
    expect(screen.getByRole("link", { name: /s'inscrire/i })).toHaveAttribute("href", "/register");
  });

  it("affiche le lien mot de passe oublié", () => {
    renderLogin();
    expect(screen.getByRole("link", { name: /mot de passe oublié/i })).toHaveAttribute(
      "href",
      "/mot-de-passe-oublie",
    );
  });

  it("distingue une panne réseau des identifiants refusés et permet de réessayer", async () => {
    const user = userEvent.setup();
    mockNetworkError("post", "/v1/auth/web/login/");
    renderLogin();
    await fillLoginForm(user, { username: "admin", password: "secret" });
    const submit = screen.getByRole("button", { name: "Se connecter" });
    await user.click(submit);
    expect(await screen.findByRole("alert")).toHaveTextContent(/réessaie/i);
    const password = screen.getByLabelText("Mot de passe");
    expect(password).toHaveValue("secret");
    expect(password).toBeValid();
    expect(screen.getByLabelText("Nom d'utilisateur")).toBeValid();
    expect(notify.error).not.toHaveBeenCalled();

    mockApiError("post", "/v1/auth/web/login/", 401);
    await user.click(submit);
    await waitFor(() => expect(password).toHaveAccessibleDescription(/vérifie tes identifiants/i));
    expect(password).toBeInvalid();
    expect(notify.error).not.toHaveBeenCalled();
    await user.clear(password);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("révèle et masque le mot de passe au clavier sans soumettre ni perdre la saisie", async () => {
    const user = userEvent.setup();
    renderLogin();
    await fillLoginForm(user, { username: "admin", password: "secret" });
    const password = screen.getByLabelText("Mot de passe");
    expect(password).toHaveAttribute("type", "password");
    expect(password).not.toHaveAttribute("placeholder");
    await user.tab();
    expect(screen.getByRole("button", { name: "Afficher le mot de passe" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(password).toHaveAttribute("type", "text");
    expect(password).toHaveAttribute("autocomplete", "current-password");
    expect(password).toHaveValue("secret");
    expect(screen.getByRole("button", { name: "Masquer le mot de passe" })).toHaveFocus();
    await user.keyboard(" ");
    expect(password).toHaveAttribute("type", "password");
    expect(password).toHaveValue("secret");
    expect(screen.getByRole("button", { name: "Se connecter" })).toBeEnabled();
  });

  it("enregistre l'acceptation des documents au login réussi (repli legacy)", async () => {
    const user = userEvent.setup();
    const acceptedDocs: string[] = [];
    server.use(
      http.post("*/v1/me/terms-acceptance/", async ({ request }) => {
        const body = (await request.json()) as { document_type: string };
        acceptedDocs.push(body.document_type);
        return HttpResponse.json(
          { document_type: body.document_type, version: "x" },
          { status: 201 },
        );
      }),
    );

    renderLogin();
    await fillLoginForm(user, { username: "admin", password: "secret" });
    await user.click(screen.getByRole("button", { name: /se connecter/i }));

    expect(await screen.findByRole("heading", { name: "Accueil" })).toBeInTheDocument();
    // CGU + confidentialité enregistrées (fire-and-forget).
    await waitFor(() => expect(acceptedDocs).toEqual(expect.arrayContaining(["terms", "privacy"])));
  });
});

describe("LoginRoute — second facteur (2FA)", () => {
  beforeEach(() => {
    server.use(http.get("*/v1/me/", () => HttpResponse.json(null, { status: 401 })));
  });

  async function submitCredentials() {
    const user = userEvent.setup();
    const { queryClient } = renderLogin();
    await fillLoginForm(user, { username: "admin", password: "2fa" });
    await user.click(screen.getByRole("button", { name: /se connecter/i }));
    await screen.findByRole("heading", { name: /vérification en deux étapes/i });
    return { user, queryClient };
  }

  it("bascule sur l'écran de code après des identifiants valides (aucune session posée)", async () => {
    const { queryClient } = await submitCredentials();
    expect(screen.getByLabelText("Code de vérification")).toBeInTheDocument();
    // 2FA requise → le cache `me` n'est PAS peuplé tant que le code n'est pas validé.
    expect(queryClient.getQueryData(["me"])).toBeFalsy();
  });

  it("complète le login avec un code TOTP valide (happy path)", async () => {
    const { user, queryClient } = await submitCredentials();
    await user.type(screen.getByLabelText("Code de vérification"), "123456");
    await user.click(screen.getByRole("button", { name: /confirmer la connexion/i }));
    expect(await screen.findByRole("heading", { name: "Accueil" })).toBeInTheDocument();
    expect(queryClient.getQueryData(["me"])).toMatchObject({ username: "admin" });
  });

  it("affiche une erreur sur code TOTP invalide", async () => {
    const { user, queryClient } = await submitCredentials();
    await user.type(screen.getByLabelText("Code de vérification"), "000000");
    await user.click(screen.getByRole("button", { name: /confirmer la connexion/i }));
    await waitFor(() => expect(screen.getByText(/code invalide/i)).toBeInTheDocument());
    expect(screen.getByLabelText("Code de vérification")).toHaveAccessibleDescription(
      "Code invalide. Réessaie.",
    );
    // Échec → aucune session.
    expect(queryClient.getQueryData(["me"])).toBeFalsy();
  });

  it("invite à revenir à la connexion si la session 2FA a expiré", async () => {
    const { user } = await submitCredentials();
    mockApiError("post", "/v1/auth/2fa/login/", 401);
    const code = screen.getByLabelText("Code de vérification");
    await user.type(code, "123456");
    await user.click(screen.getByRole("button", { name: "Confirmer la connexion" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/session.*expiré/i);
    expect(code).toBeValid();
    expect(screen.getByRole("button", { name: "Confirmer la connexion" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Retour à la connexion" }));
    expect(await screen.findByLabelText("Nom d'utilisateur")).toHaveValue("admin");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("replace le focus sur le code choisi et associe l’erreur au code de secours", async () => {
    const { user } = await submitCredentials();
    expect(screen.getByLabelText("Code de vérification")).toHaveFocus();
    await user.click(screen.getByRole("button", { name: /utiliser un code de secours/i }));
    const recovery = screen.getByLabelText("Code de secours");
    expect(recovery).toHaveFocus();
    await user.keyboard("invalide{Enter}");
    await screen.findByRole("alert");
    expect(recovery).toHaveAccessibleDescription("Code invalide. Réessaie.");
    expect(recovery).toHaveAttribute("aria-invalid", "true");
    await user.click(screen.getByRole("button", { name: /utiliser un code de l'application/i }));
    expect(screen.getByLabelText("Code de vérification")).toHaveFocus();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("permet de se connecter avec un code de secours", async () => {
    const { user, queryClient } = await submitCredentials();
    await user.click(screen.getByRole("button", { name: /utiliser un code de secours/i }));
    await user.type(screen.getByLabelText("Code de secours"), "recovery-1");
    await user.click(screen.getByRole("button", { name: /confirmer la connexion/i }));
    expect(await screen.findByRole("heading", { name: "Accueil" })).toBeInTheDocument();
    expect(queryClient.getQueryData(["me"])).toMatchObject({ username: "admin" });
  });
});
