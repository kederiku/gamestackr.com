/**
 * Tests de l'inscription publique — gate consentement + auto-login.
 */

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RegisterRoute from "@/routes/register";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

// On mocke `sonner` pour capturer le message exact passé au toast d'erreur
// (vérifie qu'on n'expose PAS le message backend révélant l'existence du compte).
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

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

  it("affiche role=alert sur l'erreur mismatch de mot de passe", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/register", Component: RegisterRoute }], {
      initialEntries: ["/register"],
    });
    const passwords = document.querySelectorAll('input[type="password"]');
    await user.type(passwords[0] as HTMLElement, "Password1!");
    await user.type(passwords[1] as HTMLElement, "Different1!");
    // L'erreur mismatch doit être annoncée via role=alert.
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByRole("alert")).toHaveTextContent(/ne correspondent pas/i);
  });

  it("affiche role=alert sur l'erreur d'inscription (réponse backend)", async () => {
    const user = userEvent.setup();
    server.use(
      http.post("*/v1/auth/register/", () =>
        HttpResponse.json({ detail: "error" }, { status: 400 }),
      ),
    );
    renderRoute([{ path: "/register", Component: RegisterRoute }], {
      initialEntries: ["/register"],
    });
    await fillForm(user);
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /créer mon compte/i }));
    await waitFor(() => {
      const alerts = screen.getAllByRole("alert");
      expect(alerts.length).toBeGreaterThan(0);
    });
  });

  it("le checkbox CGU a aria-required='true'", () => {
    renderRoute([{ path: "/register", Component: RegisterRoute }], {
      initialEntries: ["/register"],
    });
    const checkbox = screen.getByRole("checkbox");
    expect(checkbox).toHaveAttribute("aria-required", "true");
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
    // La redirection post-succès vers /verifier-email touche le bug rr7+jsdom
    // AbortSignal — on assert sur l'effet observable : l'API register est
    // appelée et AUCUNE session n'est ouverte (cache ["me"] vide).
    const user = userEvent.setup();
    let registered = false;
    server.use(
      http.post("*/v1/auth/register/", async ({ request }) => {
        const body = (await request.json()) as { email: string };
        registered = true;
        return HttpResponse.json(
          { id: 2, email: body.email, username: "newuser" },
          { status: 201 },
        );
      }),
    );
    const { queryClient } = renderRoute([{ path: "/register", Component: RegisterRoute }], {
      initialEntries: ["/register"],
    });
    await fillForm(user);
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /créer mon compte/i }));

    await waitFor(() => expect(registered).toBe(true));
    expect(queryClient.getQueryData(["me"])).toBeFalsy();
  });

  it("n'expose pas le message backend d'e-mail déjà utilisé (anti-énumération)", async () => {
    const user = userEvent.setup();
    // Le backend renvoie un message qui confirmerait l'existence du compte.
    server.use(
      http.post("*/v1/auth/register/", () =>
        HttpResponse.json({ email: ["Un compte existe déjà avec cet e-mail."] }, { status: 400 }),
      ),
    );
    renderRoute([{ path: "/register", Component: RegisterRoute }], {
      initialEntries: ["/register"],
    });
    await fillForm(user);
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /créer mon compte/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    const msg = (toast.error as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as string;
    // Message générique, qui ne confirme pas l'existence d'un compte.
    expect(msg).not.toMatch(/existe déjà|déjà utilis/i);
    expect(msg).toMatch(/inscription impossible/i);
  });
});
