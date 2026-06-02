/**
 * Tests de l'inscription publique — gate consentement + auto-login.
 */

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import RegisterRoute from "@/routes/register";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

describe("RegisterRoute", () => {
  beforeEach(() => {
    // Pas connecté → le formulaire s'affiche (sinon <Navigate />).
    server.use(http.get("*/v1/me/", () => HttpResponse.json(null, { status: 401 })));
  });

  async function fillForm(user: ReturnType<typeof userEvent.setup>) {
    const inputs = screen.getAllByRole("textbox"); // username + email
    await user.type(inputs[0] as HTMLElement, "newuser");
    await user.type(inputs[1] as HTMLElement, "new@example.com");
    const passwords = document.querySelectorAll('input[type="password"]');
    await user.type(passwords[0] as HTMLElement, "Str0ngPassw0rd!");
    await user.type(passwords[1] as HTMLElement, "Str0ngPassw0rd!");
  }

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

  it("crée le compte puis affiche l'écran de vérification d'e-mail (pas d'auto-login)", async () => {
    const user = userEvent.setup();
    const { queryClient } = renderRoute([{ path: "/register", Component: RegisterRoute }], {
      initialEntries: ["/register"],
    });
    await fillForm(user);
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /créer mon compte/i }));

    // Double opt-in : message « vérifie tes e-mails » + e-mail affiché, et
    // surtout PAS de session ouverte (cache ["me"] vide).
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /vérifie tes e-mails/i })).toBeInTheDocument(),
    );
    expect(screen.getByText(/new@example\.com/)).toBeInTheDocument();
    expect(queryClient.getQueryData(["me"])).toBeFalsy();
  });

  it("permet de renvoyer l'e-mail de vérification", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/register", Component: RegisterRoute }], {
      initialEntries: ["/register"],
    });
    await fillForm(user);
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /créer mon compte/i }));
    await screen.findByRole("heading", { name: /vérifie tes e-mails/i });

    await user.click(screen.getByRole("button", { name: /renvoyer l'e-mail/i }));
    // Pas d'erreur → le bouton reste présent (mutation résolue par le handler MSW).
    expect(screen.getByRole("button", { name: /renvoyer l'e-mail/i })).toBeInTheDocument();
  });
});
