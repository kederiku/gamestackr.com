/**
 * Tests de la réinitialisation de mot de passe par code (/mot-de-passe-oublie).
 */

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";
import Root from "@/root";
import MotDePasseOublieRoute from "@/routes/mot-de-passe-oublie";
import { server } from "../msw/server";
import { mockApiError, renderRoute } from "../utils";

// JSDOM ne sait pas analyser les directives CSS de Tailwind importées par Root.
vi.mock("@/styles/globals.css", () => ({}));

function renderPage(initialEntries: string[] = ["/mot-de-passe-oublie"]) {
  return renderRoute([{ path: "/mot-de-passe-oublie", Component: MotDePasseOublieRoute }], {
    initialEntries,
  });
}

describe("MotDePasseOublieRoute", () => {
  it("affiche l'échec d'envoi du code sur la page hors du layout principal", async () => {
    const user = userEvent.setup();
    mockApiError("post", "/v1/auth/password/reset/request/", 503);
    renderRoute(
      [
        {
          Component: Root,
          children: [{ path: "/mot-de-passe-oublie", Component: MotDePasseOublieRoute }],
        },
      ],
      { initialEntries: ["/mot-de-passe-oublie?email=toi%40exemple.fr"] },
    );

    await user.click(screen.getByRole("button", { name: /envoyer un code/i }));
    expect(await screen.findByText(/impossible d'envoyer le code/i)).toBeInTheDocument();
  });

  it("affiche d'abord l'étape de demande (e-mail)", () => {
    renderPage();
    expect(screen.getByRole("heading", { name: /mot de passe oublié/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /envoyer un code/i })).toBeInTheDocument();
  });

  it("passe à l'étape de confirmation après l'envoi du code", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByPlaceholderText("toi@exemple.fr"), "toi@exemple.fr");
    await user.click(screen.getByRole("button", { name: /envoyer un code/i }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /nouveau mot de passe/i })).toBeInTheDocument(),
    );
    // L'e-mail est conservé d'une étape à l'autre.
    expect(screen.getByDisplayValue("toi@exemple.fr")).toBeInTheDocument();
  });

  it("envoie { email, code, new_password } à la confirmation (happy path)", async () => {
    // La redirection post-succès touche le bug rr7+jsdom AbortSignal — on
    // assert sur le payload reçu par l'API, pas sur le rendu de la destination.
    const user = userEvent.setup();
    let payload: { email?: string; code?: string; new_password?: string } | null = null;
    server.use(
      http.post("*/v1/auth/password/reset/confirm/", async ({ request }) => {
        payload = (await request.json()) as {
          email: string;
          code: string;
          new_password: string;
        };
        return HttpResponse.json({ detail: "ok" });
      }),
    );
    renderPage();

    await user.type(screen.getByPlaceholderText("toi@exemple.fr"), "toi@exemple.fr");
    await user.click(screen.getByRole("button", { name: /envoyer un code/i }));
    await screen.findByRole("heading", { name: /nouveau mot de passe/i });

    await user.type(screen.getByPlaceholderText("123456"), "123456");
    await user.type(screen.getByPlaceholderText("••••••••"), "Sup3rStr0ng!Pwd");
    await user.click(screen.getByRole("button", { name: /^réinitialiser$/i }));

    await waitFor(() =>
      expect(payload).toEqual({
        email: "toi@exemple.fr",
        code: "123456",
        new_password: "Sup3rStr0ng!Pwd",
      }),
    );
  });

  it("affiche une erreur quand le code est invalide", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByPlaceholderText("toi@exemple.fr"), "toi@exemple.fr");
    await user.click(screen.getByRole("button", { name: /envoyer un code/i }));
    await screen.findByRole("heading", { name: /nouveau mot de passe/i });

    await user.type(screen.getByPlaceholderText("123456"), "000000");
    await user.type(screen.getByPlaceholderText("••••••••"), "Sup3rStr0ng!Pwd");
    await user.click(screen.getByRole("button", { name: /^réinitialiser$/i }));

    await waitFor(() =>
      expect(screen.getByText(/code invalide ou mot de passe trop faible/i)).toBeInTheDocument(),
    );
  });

  it("affiche un indicateur de robustesse du nouveau mot de passe", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByPlaceholderText("toi@exemple.fr"), "toi@exemple.fr");
    await user.click(screen.getByRole("button", { name: /envoyer un code/i }));
    await screen.findByRole("heading", { name: /nouveau mot de passe/i });

    await user.type(screen.getByPlaceholderText("••••••••"), "Sup3rStr0ng!Pwd");
    expect(screen.getByText(/robustesse\s*:/i)).toBeInTheDocument();
  });
});
