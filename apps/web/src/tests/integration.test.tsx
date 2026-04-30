import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import BrowseRoute from "@/routes/browse";
import GameDetailRoute from "@/routes/games.$slug";
import LoginRoute from "@/routes/login";
import { server } from "./msw/server";
import { renderRoute } from "./utils";

describe("Login flow", () => {
  it("appelle /api/auth/web/login/ et hydrate ['me'] avec le user au succès", async () => {
    const user = userEvent.setup();
    server.use(http.get("*/api/me/", () => HttpResponse.json(null, { status: 401 })));

    const { queryClient } = renderRoute([{ path: "/login", Component: LoginRoute }], {
      initialEntries: ["/login"],
    });

    await user.type(screen.getByPlaceholderText("admin"), "admin");
    await user.type(screen.getByPlaceholderText("••••••••"), "secret");
    await user.click(screen.getByRole("button", { name: "Se connecter" }));

    // Le useLogin onSuccess fait setQueryData(["me"], user) — vérifions ça plutôt
    // que la nav (RR7+MSW2+jsdom ont une interaction AbortSignal cassée).
    await waitFor(
      () => {
        const me = queryClient.getQueryData<{ username: string }>(["me"]);
        expect(me?.username).toBe("admin");
      },
      { timeout: 3000 },
    );
  });

  it("affiche une erreur quand les identifiants sont invalides", async () => {
    const user = userEvent.setup();
    server.use(http.get("*/api/me/", () => HttpResponse.json(null, { status: 401 })));

    renderRoute([{ path: "/login", Component: LoginRoute }], { initialEntries: ["/login"] });

    await user.type(screen.getByPlaceholderText("admin"), "admin");
    await user.type(screen.getByPlaceholderText("••••••••"), "wrong");
    await user.click(screen.getByRole("button", { name: "Se connecter" }));

    await waitFor(() => expect(screen.getByText(/échec de la connexion/i)).toBeInTheDocument());
  });
});

describe("Browse search", () => {
  it("filtre la grille via la SearchBar (debounce + MSW)", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/browse", Component: BrowseRoute }], { initialEntries: ["/browse"] });

    // Les deux jeux fakes (Hollow Knight + Celeste) sont rendus initialement.
    // `getAllByText` car le name apparaît dans la card ET dans le placeholder.
    await waitFor(() => expect(screen.getAllByText("Hollow Knight").length).toBeGreaterThan(0));
    expect(screen.getAllByText("Celeste").length).toBeGreaterThan(0);

    const input = screen.getByRole("searchbox");
    await user.type(input, "celeste");

    // Après debounce (500ms) + fetch MSW filtré, Hollow Knight disparaît.
    await waitFor(() => expect(screen.queryByText("Hollow Knight")).not.toBeInTheDocument(), {
      timeout: 2000,
    });
    expect(screen.getAllByText("Celeste").length).toBeGreaterThan(0);
  });
});

describe("Game Detail", () => {
  it("affiche le jeu correspondant au slug d'URL", async () => {
    renderRoute([{ path: "/games/:slug", Component: GameDetailRoute }], {
      initialEntries: ["/games/hollow-knight"],
    });

    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Hollow Knight" })).toBeInTheDocument(),
    );
    expect(screen.getByText(/metroidvania de team cherry/i)).toBeInTheDocument();
  });

  it("affiche EmptyState quand le slug n'existe pas", async () => {
    renderRoute([{ path: "/games/:slug", Component: GameDetailRoute }], {
      initialEntries: ["/games/inexistant"],
    });

    await waitFor(() => expect(screen.getByText("Jeu introuvable")).toBeInTheDocument());
  });
});
