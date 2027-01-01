/**
 * Tests de la route /profile — déconnexion (succès + échec réseau).
 *
 * Couvre le bug : `logout.mutateAsync()` sans try/catch laissait une promesse
 * rejetée non gérée sur échec (réseau / 5xx), navigate() jamais appelé, aucun
 * feedback. Le fix enveloppe dans try/catch : toast d'erreur sur échec +
 * navigation home dans tous les cas.
 */

import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { notify } from "@/lib/toast";
import ProfileRoute from "@/routes/profile";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

vi.mock("@/lib/toast", () => ({
  notify: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

function renderProfile() {
  return renderRoute(
    [
      { path: "/profile", Component: ProfileRoute },
      { path: "/", element: <div>Accueil</div> },
    ],
    { initialEntries: ["/profile"] },
  );
}

describe("ProfileRoute — déconnexion", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("appelle le logout sans toast d'erreur quand il réussit", async () => {
    const user = userEvent.setup();
    let logoutCalled = false;
    server.use(
      http.post("*/v1/auth/web/logout/", () => {
        logoutCalled = true;
        return HttpResponse.json({});
      }),
    );
    renderProfile();

    const logoutBtn = await screen.findByRole("button", { name: /se déconnecter/i });
    await user.click(logoutBtn);

    expect(await screen.findByText("Accueil")).toBeInTheDocument();
    expect(logoutCalled).toBe(true);
    expect(notify.error).not.toHaveBeenCalled();
  });

  it("affiche un toast d'erreur si le logout échoue (pas de rejet silencieux)", async () => {
    const user = userEvent.setup();
    server.use(
      http.post("*/v1/auth/web/logout/", () =>
        HttpResponse.json({ detail: "Service indisponible" }, { status: 500 }),
      ),
    );
    renderProfile();

    const logoutBtn = await screen.findByRole("button", { name: /se déconnecter/i });
    await user.click(logoutBtn);

    expect(await screen.findByText("Accueil")).toBeInTheDocument();
    expect(notify.error).toHaveBeenCalledTimes(1);
  });
});
