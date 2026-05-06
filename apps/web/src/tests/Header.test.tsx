import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { Header } from "@/components/Header";
import { server } from "./msw/server";
import { withQueryClientAndRouter } from "./utils";

describe("Header", () => {
  it("rend le logo Gamestackr et les liens de nav (desktop)", () => {
    server.use(http.get("*/v1/me/", () => HttpResponse.json(null, { status: 401 })));
    render(withQueryClientAndRouter(<Header />));
    expect(screen.getByText("Gamestackr")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Accueil" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Explorer" })).toBeInTheDocument();
  });

  it("affiche un bouton 'Se connecter' quand l'utilisateur n'est pas authentifié", async () => {
    server.use(http.get("*/v1/me/", () => HttpResponse.json(null, { status: 401 })));
    render(withQueryClientAndRouter(<Header />));
    await waitFor(() => {
      expect(screen.getAllByRole("link", { name: "Se connecter" }).length).toBeGreaterThan(0);
    });
  });

  it("affiche l'avatar utilisateur quand authentifié", async () => {
    render(withQueryClientAndRouter(<Header />));
    // Le handler MSW par défaut retourne user "admin" → l'avatar doit
    // apparaître après le settle de la query.
    await waitFor(() => {
      expect(screen.getByLabelText("Menu utilisateur")).toBeInTheDocument();
    });
  });

  it("ouvre le dropdown avec Profil + Se déconnecter au click sur l'avatar", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<Header />));
    const avatarBtn = await screen.findByLabelText("Menu utilisateur");
    await user.click(avatarBtn);
    expect(screen.getByRole("link", { name: /Profil/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Se déconnecter/i })).toBeInTheDocument();
  });

  it("appelle l'API logout au click sur 'Se déconnecter'", async () => {
    const user = userEvent.setup();
    let logoutCalled = false;
    server.use(
      http.post("*/v1/auth/web/logout/", () => {
        logoutCalled = true;
        return HttpResponse.json({});
      }),
    );

    render(withQueryClientAndRouter(<Header />));
    const avatarBtn = await screen.findByLabelText("Menu utilisateur");
    await user.click(avatarBtn);
    await user.click(screen.getByRole("button", { name: /Se déconnecter/i }));
    await waitFor(() => expect(logoutCalled).toBe(true));
  });
});
