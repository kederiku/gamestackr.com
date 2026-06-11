/**
 * Tests de la page de connexion — notice de consentement + capture au login.
 */

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import LoginRoute from "@/routes/login";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

describe("LoginRoute — consentement", () => {
  beforeEach(() => {
    // Pas connecté → le formulaire s'affiche.
    server.use(http.get("*/v1/me/", () => HttpResponse.json(null, { status: 401 })));
  });

  it("affiche la notice de consentement + le lien d'inscription", () => {
    renderRoute([{ path: "/login", Component: LoginRoute }], { initialEntries: ["/login"] });
    expect(screen.getByRole("link", { name: /cgu/i })).toHaveAttribute("href", "/cgu");
    expect(screen.getByRole("link", { name: /politique de confidentialité/i })).toHaveAttribute(
      "href",
      "/confidentialite",
    );
    expect(screen.getByRole("link", { name: /s'inscrire/i })).toHaveAttribute("href", "/register");
  });

  it("affiche le lien mot de passe oublié", () => {
    renderRoute([{ path: "/login", Component: LoginRoute }], { initialEntries: ["/login"] });
    expect(screen.getByRole("link", { name: /mot de passe oublié/i })).toHaveAttribute(
      "href",
      "/mot-de-passe-oublie",
    );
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

    renderRoute([{ path: "/login", Component: LoginRoute }], { initialEntries: ["/login"] });
    await user.type(screen.getByPlaceholderText("admin"), "admin");
    await user.type(screen.getByPlaceholderText("••••••••"), "secret");
    await user.click(screen.getByRole("button", { name: /se connecter/i }));

    // CGU + confidentialité enregistrées (fire-and-forget).
    await waitFor(() => expect(acceptedDocs).toEqual(expect.arrayContaining(["terms", "privacy"])));
  });
});

describe("LoginRoute — second facteur (2FA)", () => {
  beforeEach(() => {
    server.use(http.get("*/v1/me/", () => HttpResponse.json(null, { status: 401 })));
  });

  /**
   * Saisit des identifiants déclenchant la branche 2FA (mot de passe `2fa`).
   * Retourne `user` + le `queryClient` pour observer le cache `["me"]` (la
   * navigation post-succès touche le bug rr7+jsdom AbortSignal — on assert sur
   * l'effet observable, pas sur le rendu de la destination, cf. auth-flows).
   */
  async function submitCredentials() {
    const user = userEvent.setup();
    const { queryClient } = renderRoute([{ path: "/login", Component: LoginRoute }], {
      initialEntries: ["/login"],
    });
    await user.type(screen.getByPlaceholderText("admin"), "admin");
    await user.type(screen.getByPlaceholderText("••••••••"), "2fa");
    await user.click(screen.getByRole("button", { name: /se connecter/i }));
    await screen.findByRole("heading", { name: /vérification en deux étapes/i });
    return { user, queryClient };
  }

  it("bascule sur l'écran de code après des identifiants valides (aucune session posée)", async () => {
    const { queryClient } = await submitCredentials();
    expect(screen.getByPlaceholderText("123456")).toBeInTheDocument();
    // 2FA requise → le cache `me` n'est PAS peuplé tant que le code n'est pas validé.
    expect(queryClient.getQueryData(["me"])).toBeFalsy();
  });

  it("complète le login avec un code TOTP valide (happy path)", async () => {
    const { user, queryClient } = await submitCredentials();
    await user.type(screen.getByPlaceholderText("123456"), "123456");
    await user.click(screen.getByRole("button", { name: /confirmer la connexion/i }));
    // `completeTwoFactorLogin.onSuccess` → setQueryData(["me"], user).
    await waitFor(() => {
      const me = queryClient.getQueryData<{ username: string }>(["me"]);
      expect(me?.username).toBe("admin");
    });
  });

  it("affiche une erreur sur code TOTP invalide", async () => {
    const { user, queryClient } = await submitCredentials();
    await user.type(screen.getByPlaceholderText("123456"), "000000");
    await user.click(screen.getByRole("button", { name: /confirmer la connexion/i }));
    await waitFor(() => expect(screen.getByText(/code invalide/i)).toBeInTheDocument());
    // Échec → aucune session.
    expect(queryClient.getQueryData(["me"])).toBeFalsy();
  });

  it("permet de se connecter avec un code de secours", async () => {
    const { user, queryClient } = await submitCredentials();
    await user.click(screen.getByRole("button", { name: /utiliser un code de secours/i }));
    await user.type(screen.getByPlaceholderText("xxxx-xxxx"), "recovery-1");
    await user.click(screen.getByRole("button", { name: /confirmer la connexion/i }));
    await waitFor(() => {
      const me = queryClient.getQueryData<{ username: string }>(["me"]);
      expect(me?.username).toBe("admin");
    });
  });
});
