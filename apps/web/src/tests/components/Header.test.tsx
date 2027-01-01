import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { Header } from "@/components/Header";
import { server } from "../msw/server";
import { withQueryClientAndRouter } from "../utils";

describe("Header", () => {
  it("rend le logo GameStackr et les liens de nav (desktop)", () => {
    server.use(http.get("*/v1/me/", () => HttpResponse.json(null, { status: 401 })));
    render(withQueryClientAndRouter(<Header />));
    // Le logo est splitté en 2 spans ("Game" + "Stackr" gradient) pour
    // l'effet typographique → on cherche chaque part séparément.
    expect(screen.getByText("Game")).toBeInTheDocument();
    expect(screen.getByText("Stackr")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Accueil" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Catalogue" })).toBeInTheDocument();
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

// ---------------------------------------------------------------------------
// Header — interactions user (dropdown, click-outside, burger mobile)
// ---------------------------------------------------------------------------

describe("Header — interactions user", () => {
  it("user connecté : avatar dropdown open via click", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<Header />));
    const avatarBtn = await screen.findByLabelText(/menu utilisateur/i);
    await user.click(avatarBtn);
    expect(avatarBtn.getAttribute("aria-expanded")).toBe("true");
    // Profil link visible.
    expect(screen.getByRole("link", { name: /profil/i })).toBeInTheDocument();
  });

  it("dropdown se ferme via click-outside (mousedown)", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<Header />));
    const avatarBtn = await screen.findByLabelText(/menu utilisateur/i);
    await user.click(avatarBtn);
    expect(avatarBtn.getAttribute("aria-expanded")).toBe("true");

    // Click sur le body (outside du dropdown).
    document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    await waitFor(() => expect(avatarBtn.getAttribute("aria-expanded")).toBe("false"));
  });

  it("user anonyme : CTA 'Se connecter' visible au lieu d'avatar", async () => {
    server.use(http.get("*/v1/me/", () => HttpResponse.json(null, { status: 401 })));
    render(withQueryClientAndRouter(<Header />));
    await waitFor(() => {
      expect(screen.queryByLabelText(/menu utilisateur/i)).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: /se connecter/i })).toBeInTheDocument();
    });
  });

  it("anonyme : icône « Ma file » visible dans la barre", async () => {
    server.use(http.get("*/v1/me/", () => HttpResponse.json(null, { status: 401 })));
    render(withQueryClientAndRouter(<Header />));
    await waitFor(() =>
      expect(screen.getAllByRole("link", { name: "Ma file" }).length).toBeGreaterThan(0),
    );
  });

  it("connecté : « Ma file » seulement dans le menu avatar (pas dans la barre)", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<Header />));
    // Menus fermés → aucun lien « Ma file » visible (il vit dans le dropdown).
    await screen.findByLabelText(/menu utilisateur/i);
    expect(screen.queryByRole("link", { name: "Ma file" })).not.toBeInTheDocument();
    // À l'ouverture du menu avatar, « Ma file » apparaît.
    await user.click(screen.getByLabelText(/menu utilisateur/i));
    expect(screen.getByRole("link", { name: "Ma file" })).toBeInTheDocument();
  });

  it("burger menu mobile open via click", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<Header />));
    const burger = screen.getByRole("button", { name: /^menu$/i });
    expect(burger.getAttribute("aria-expanded")).toBe("false");
    await user.click(burger);
    expect(burger.getAttribute("aria-expanded")).toBe("true");
  });
});

it("rend le focus au bouton de menu après Échap sur un lien mobile", async () => {
  const user = userEvent.setup();
  render(withQueryClientAndRouter(<Header />));
  const menu = screen.getByRole("button", { name: "Menu" });
  await user.click(menu);
  await user.tab();
  expect(menu).not.toHaveFocus();
  await user.keyboard("{Escape}");
  expect(menu).toHaveAttribute("aria-expanded", "false");
  expect(menu).toHaveFocus();
});

it("ferme la navigation mobile quand Tab passe au contenu sans reprendre le focus", async () => {
  const user = userEvent.setup();
  render(
    withQueryClientAndRouter(
      <>
        <Header />
        <button type="button">Suite</button>
      </>,
    ),
  );
  const menu = screen.getByRole("button", { name: "Menu" });
  await user.click(menu);
  const links = screen
    .getByRole("navigation", { name: "Navigation mobile" })
    .querySelectorAll("a, button");
  (links[links.length - 1] as HTMLElement).focus();
  await user.tab();
  expect(screen.getByRole("button", { name: "Suite" })).toHaveFocus();
  expect(menu).toHaveAttribute("aria-expanded", "false");
});
