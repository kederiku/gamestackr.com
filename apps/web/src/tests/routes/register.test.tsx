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

  it("crée le compte puis enchaîne l'auto-login (cache ['me'] rempli)", async () => {
    const user = userEvent.setup();
    const { queryClient } = renderRoute(
      [
        { path: "/register", Component: RegisterRoute },
        { path: "/", element: <div>Accueil</div> },
      ],
      { initialEntries: ["/register"] },
    );
    await fillForm(user);
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /créer mon compte/i }));

    await waitFor(() => expect(queryClient.getQueryData(["me"])).toBeTruthy(), { timeout: 3000 });
  });
});
