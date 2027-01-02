import { queryKeys } from "@gamestackr/api-client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { Header } from "@/components/Header";
import { SessionExpiredWatcher } from "@/components/SessionExpiredWatcher";
import { notify } from "@/lib/toast";
import { server } from "../msw/server";
import { renderRoute, withQueryClientAndRouter } from "../utils";

vi.mock("@/lib/toast", () => ({ notify: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

it.each([
  200, 401,
])("reconnaît une expiration sans relancer la vérification en cours (renouvellement %i)", async (refreshStatus) => {
  vi.mocked(notify.info).mockClear();
  const { queryClient } = renderRoute([
    {
      path: "/",
      element: (
        <>
          <Header />
          <SessionExpiredWatcher />
        </>
      ),
    },
  ]);
  await screen.findByRole("button", { name: "Menu utilisateur" });
  let attempts = 0;
  server.use(
    http.get("*/v1/me/", () => {
      attempts++;
      // Borner les appels en cas de régression de la boucle d’invalidation.
      if (attempts > 2) return HttpResponse.json({ id: 2, username: "test" });
      return HttpResponse.json({}, { status: 401 });
    }),
    http.post("*/v1/auth/web/refresh/", () => HttpResponse.json({}, { status: refreshStatus })),
  );
  await act(() => queryClient.invalidateQueries({ queryKey: queryKeys.me() }));
  expect(await screen.findByRole("link", { name: "Se connecter" })).toBeVisible();
  expect(attempts).toBe(refreshStatus === 200 ? 2 : 1);
  expect(queryClient.getQueryData(queryKeys.me())).toBeFalsy();
  expect(notify.info).toHaveBeenCalledOnce();
});

it.each([
  "desktop",
  "mobile",
])("propose de revérifier le compte sans lien de connexion sur %s", async (layout) => {
  const user = userEvent.setup();
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  server.use(http.get("*/v1/me/", () => HttpResponse.error()));
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Header />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(screen.getByRole("status", { name: /vérification de ta session/i })).toBeInTheDocument();
  if (layout === "mobile") await user.click(screen.getByRole("button", { name: "Menu" }));
  const scope =
    layout === "mobile"
      ? within(screen.getByRole("navigation", { name: "Navigation mobile" }))
      : screen;
  const retry = await scope.findByRole("button", { name: /compte indisponible.*réessayer/i });
  expect(scope.queryByRole("link", { name: "Se connecter" })).toBeNull();
  expect(scope.getByRole("link", { name: "Ma file" })).toHaveAttribute("href", "/favorites");
  server.use(http.get("*/v1/me/", () => HttpResponse.json({ id: 8, username: "test" })));
  await user.click(retry);
  if (layout === "mobile") expect(await scope.findByRole("link", { name: "Profil" })).toBeVisible();
  else expect(await scope.findByRole("button", { name: "Menu utilisateur" })).toBeVisible();
});

it.each([
  "Menu utilisateur",
  "Menu",
])("garde %s ouvert et permet de retenter une déconnexion refusée", async (name) => {
  const user = userEvent.setup();
  const { router } = renderRoute(
    [
      { path: "/browse", Component: Header },
      { path: "/", element: <h1>Accueil</h1> },
    ],
    { initialEntries: ["/browse"] },
  );
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  let calls = 0;
  server.use(
    http.post("*/v1/auth/web/logout/", async () => {
      calls += 1;
      await pending;
      return calls === 1 ? HttpResponse.error() : new HttpResponse(null, { status: 204 });
    }),
  );
  vi.mocked(notify.error).mockClear();
  await user.click(await screen.findByRole("button", { name }));
  const logout = await screen.findByRole("button", { name: "Se déconnecter" });
  await user.click(logout);
  expect(logout).toHaveAttribute("aria-busy", "true");
  await user.keyboard("{Enter}");
  expect(calls).toBe(1);
  finish();
  await waitFor(() =>
    expect(notify.error).toHaveBeenCalledWith(expect.stringMatching(/déconnecter/i)),
  );
  expect(router.state.location.pathname).toBe("/browse");
  expect(screen.getByRole("button", { name })).toHaveAttribute("aria-expanded", "true");
  expect(logout).toHaveFocus();
  await user.click(logout);
  expect(await screen.findByRole("heading", { name: "Accueil" })).toBeVisible();
});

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

it.each([
  "Menu utilisateur",
  "Menu",
])("rend le focus à %s même si le navigateur n’a pas focalisé le bouton au clic", async (name) => {
  const user = userEvent.setup();
  render(withQueryClientAndRouter(<Header />));
  const menu = await screen.findByRole("button", { name });
  screen.getByRole("link", { name: "GameStackr" }).focus();
  fireEvent.click(menu);
  await user.tab();
  expect(document.getElementById(menu.getAttribute("aria-controls") ?? "")).toContainElement(
    document.activeElement as HTMLElement,
  );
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

it("rend le focus à la recherche si Ctrl+K a fermé le menu contenant le lien d’origine", async () => {
  const user = userEvent.setup();
  render(withQueryClientAndRouter(<Header />));
  const trigger = screen.getByRole("button", { name: /rechercher un jeu/i });
  const account = await screen.findByRole("button", { name: "Menu utilisateur" });
  await user.click(account);
  await user.tab();
  expect(screen.getByRole("link", { name: "Ma file" })).toHaveFocus();
  await user.keyboard("{Control>}k{/Control}");
  expect(await screen.findByRole("combobox", { name: "Recherche globale" })).toHaveFocus();
  await waitFor(() => expect(account).toHaveAttribute("aria-expanded", "false"));
  await user.keyboard("{Escape}");
  await waitFor(() => expect(trigger).toHaveFocus());
});

it("rend le focus au lien d’origine quand il est toujours disponible après Ctrl+K", async () => {
  const user = userEvent.setup();
  render(withQueryClientAndRouter(<Header />));
  const link = screen.getByRole("link", { name: "Catalogue" });
  link.focus();
  await user.keyboard("{Control>}k{/Control}");
  expect(await screen.findByRole("combobox", { name: "Recherche globale" })).toHaveFocus();
  await user.keyboard("{Escape}");
  expect(link).toHaveFocus();
});
