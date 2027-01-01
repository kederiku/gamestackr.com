/**
 * Navigation après connexion et déconnexion, et état du cache de session.
 * Les cas unitaires de safeNext sont dans tests/lib/safeNext.test.ts.
 */

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import LoginRoute from "@/routes/login";
import ProfileRoute from "@/routes/profile";
import { server } from "../msw/server";
import { fillLoginForm, renderRoute } from "../utils";

describe("Logout flow (P0)", () => {
  function renderProfile() {
    return renderRoute(
      [
        { path: "/profile", Component: ProfileRoute },
        { path: "/", element: <h1>Accueil</h1> },
      ],
      { initialEntries: ["/profile"] },
    );
  }

  it("appelle l'API de déconnexion et revient à l'accueil", async () => {
    const user = userEvent.setup();
    let logoutCalled = false;
    server.use(
      http.post("*/v1/auth/web/logout/", () => {
        logoutCalled = true;
        return HttpResponse.json({});
      }),
    );
    renderProfile();

    await user.click(await screen.findByRole("button", { name: /se déconnecter/i }));
    expect(await screen.findByRole("heading", { name: "Accueil" })).toBeInTheDocument();
    expect(logoutCalled).toBe(true);
  });

  it("vide le cache de session après déconnexion", async () => {
    const user = userEvent.setup();
    let logoutFired = false;
    server.use(
      http.post("*/v1/auth/web/logout/", () => {
        logoutFired = true;
        return HttpResponse.json({});
      }),
    );

    const { queryClient } = renderProfile();
    const logoutButton = await screen.findByRole("button", { name: /se déconnecter/i });
    expect(queryClient.getQueryData(["me"])).toBeTruthy();

    // Une éventuelle relecture du profil après déconnexion doit renvoyer 401.
    server.use(http.get("*/v1/me/", () => HttpResponse.json(null, { status: 401 })));
    await user.click(logoutButton);

    expect(await screen.findByRole("heading", { name: "Accueil" })).toBeInTheDocument();
    expect(logoutFired).toBe(true);
    expect(queryClient.getQueryData(["me"])).toBeFalsy();
  });

  it("conserve la session et permet de réessayer la déconnexion après un 500", async () => {
    const user = userEvent.setup();
    let logoutAttempted = false;
    server.use(
      http.post("*/v1/auth/web/logout/", () => {
        if (logoutAttempted) return HttpResponse.json({});
        logoutAttempted = true;
        return HttpResponse.json({ detail: "Server error" }, { status: 500 });
      }),
    );

    const { queryClient } = renderProfile();
    const logoutButton = await screen.findByRole("button", { name: /se déconnecter/i });
    expect(queryClient.getQueryData(["me"])).toBeTruthy();
    await user.click(logoutButton);

    await waitFor(() => expect(logoutAttempted).toBe(true));
    await waitFor(() => expect(logoutButton).toBeEnabled());
    expect(screen.getByRole("heading", { name: "Profil" })).toBeVisible();
    expect(queryClient.getQueryData(["me"])).toBeTruthy();
    await user.click(logoutButton);
    expect(await screen.findByRole("heading", { name: "Accueil" })).toBeInTheDocument();
    expect(queryClient.getQueryData(["me"])).toBeFalsy();
  });
});

describe("LoginRoute — redirection après connexion", () => {
  function renderLogin(entry: string) {
    return renderRoute(
      [
        { path: "/login", Component: LoginRoute },
        { path: "/profile", element: <h1>Profil</h1> },
        { path: "/", element: <h1>Accueil</h1> },
      ],
      { initialEntries: [entry] },
    );
  }

  it.each([
    { next: "/profile?tab=settings", page: "Profil", destination: "/profile?tab=settings" },
    { next: "//attacker.com", page: "Accueil", destination: "/" },
    { next: "https://attacker.com", page: "Accueil", destination: "/" },
  ])("redirige vers $destination pour next=$next et ouvre la session", async ({
    next,
    page,
    destination,
  }) => {
    const user = userEvent.setup();
    server.use(http.get("*/v1/me/", () => HttpResponse.json(null, { status: 401 })));
    const { router, queryClient } = renderLogin(`/login?next=${encodeURIComponent(next)}`);

    await fillLoginForm(user, { username: "admin", password: "secret" });
    await user.click(screen.getByRole("button", { name: /se connecter/i }));

    expect(await screen.findByRole("heading", { name: page })).toBeInTheDocument();
    const { pathname, search } = router.state.location;
    expect(pathname + search).toBe(destination);
    expect(queryClient.getQueryData(["me"])).toMatchObject({ username: "admin" });
  });

  it("redirige vers l'accueil si la session est déjà ouverte", async () => {
    renderLogin("/login");

    expect(await screen.findByRole("heading", { name: "Accueil" })).toBeInTheDocument();
    expect(screen.queryByLabelText(/nom d'utilisateur/i)).not.toBeInTheDocument();
  });
});
