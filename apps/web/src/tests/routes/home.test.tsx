/**
 * Tests HomeRoute — branches (empty state quand rowOrder vide).
 */

import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/api/queries";
import { useHomeStore } from "@/home/store";
import HomeRoute from "@/routes/home";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

beforeEach(() => {
  useHomeStore.getState().reset();
});

function prepareRows() {
  useHomeStore.getState().generate({
    tags: Array.from({ length: 12 }, (_, id) => ({
      id,
      name: `Tag ${id}`,
      slug: `tag-${id}`,
      games_count: 30,
    })),
    genres: [],
    franchises: [],
  });
}

describe("HomeRoute — branches", () => {
  it("au retour sur l’accueil, ne redemande pas les quatre listes si les sélections existent déjà", async () => {
    prepareRows();
    const sources = vi.fn();
    server.use(
      http.get(/\/v1\/(tags|genres|franchises|creators)\//, () => {
        sources();
      }),
    );
    const { queryClient } = renderRoute([{ path: "/", Component: HomeRoute }]);
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(sources).not.toHaveBeenCalled();
  });

  it("ajoute quatre rangées sans recalculer la première, le panorama ou les derniers jeux", async ({
    onTestFinished,
  }) => {
    prepareRows();
    const { queryClient, container } = renderRoute([{ path: "/", Component: HomeRoute }]);
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    const rows = vi.spyOn(api, "useHomeRowQuery");
    const recent = vi.spyOn(api, "useGamesInfinite");
    onTestFinished(() => {
      recent.mockRestore();
      rows.mockRestore();
    });
    expect(container.querySelector("div.h-1[aria-hidden]")).toBeTruthy();
    act(() => useHomeStore.getState().loadMore());
    expect(useHomeStore.getState().visibleCount).toBe(12);
    expect.soft(rows).not.toHaveBeenCalled();
    expect.soft(recent).not.toHaveBeenCalled();
    expect(container.querySelector("div.h-1[aria-hidden]")).toBeNull();
  });

  it("conserve le statut de chargement en différant les animations des rangées éloignées", () => {
    renderRoute([{ path: "/", Component: HomeRoute }]);
    const placeholder = screen.getByRole("status", { name: "Chargement des sélections" });
    expect(placeholder).toHaveAttribute("aria-busy", "true");
    expect(placeholder.querySelectorAll('[class*="shimmer"]')).toHaveLength(0);
  });

  it("rend l'EmptyState quand rowOrder = []", async () => {
    // Forcer toutes les taxonomies à retourner [] → store.rowOrder = [].
    server.use(
      http.get("*/v1/tags/", () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
      http.get("*/v1/genres/", () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
      http.get("*/v1/franchises/", () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    renderRoute([{ path: "/", Component: HomeRoute }]);
    await waitFor(
      () => expect(screen.getByText(/aucune sélection pour le moment/i)).toBeInTheDocument(),
      { timeout: 3000 },
    );
  });

  it("500 sur une source taxonomy → EmptyState d'erreur (pas de skeleton infini)", async () => {
    // Une seule source qui échoue suffit : sans le garde-fou, sa data reste
    // undefined → la queue ne se génère jamais → skeleton à vie.
    const user = userEvent.setup();
    server.use(
      http.get("*/v1/genres/", () => new HttpResponse(null, { status: 500 }), { once: true }),
    );
    renderRoute([{ path: "/", Component: HomeRoute }]);
    await waitFor(() => expect(screen.getByText(/erreur de chargement/i)).toBeInTheDocument(), {
      timeout: 3000,
    });
    await user.click(screen.getByRole("button", { name: /réessayer/i }));
    await waitFor(() => expect(screen.queryByText(/erreur de chargement/i)).toBeNull());
  });

  it("regroupe la relance des jeux et des sélections en cas d’échec simultané", async () => {
    let down = true;
    server.use(
      http.get(/\/v1\/(games|genres)\//, () =>
        down ? new HttpResponse(null, { status: 503 }) : undefined,
      ),
    );
    const { queryClient } = renderRoute([{ path: "/", Component: HomeRoute }]);
    await screen.findByText(/erreur de chargement/i);
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    down = false;
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByRole("heading", { level: 1, name: /Hollow Knight/i })).toBeVisible();
    await waitFor(() => expect(useHomeStore.getState().rowOrder).not.toBeNull());
    expect(screen.queryByRole("button", { name: "Réessayer" })).toBeNull();
  });
});

it("donne un accès aux derniers jeux hors extensions dès l’accueil", async () => {
  server.use(
    http.get("*/v1/games/", ({ request }) => {
      const params = new URL(request.url).searchParams;
      const matches =
        params.get("category") === "MAIN_GAME" && params.get("ordering") === "-created_at";
      const results = matches ? [{ id: 8, slug: "horizon", name: "Horizon", assets: [] }] : [];
      return HttpResponse.json({ results, count: results.length, next: null, previous: null });
    }),
  );
  renderRoute([{ path: "/", Component: HomeRoute }]);
  expect(await screen.findByRole("link", { name: "Horizon" })).toHaveAttribute(
    "href",
    "/games/horizon",
  );
});

it("permet de relancer les jeux même si les catégories ont répondu", async () => {
  const user = userEvent.setup();
  let down = true;
  server.use(
    http.get("*/v1/games/", () => (down ? new HttpResponse(null, { status: 503 }) : undefined)),
  );
  renderRoute([{ path: "/", Component: HomeRoute }]);
  expect(await screen.findByText(/impossible de charger les jeux/i)).toBeVisible();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Accueil");
  down = false;
  await user.click(screen.getByRole("button", { name: "Réessayer" }));
  expect(await screen.findByRole("heading", { level: 1, name: /Hollow Knight/i })).toBeVisible();
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
});
