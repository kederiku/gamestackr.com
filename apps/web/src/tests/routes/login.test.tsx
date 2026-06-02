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
