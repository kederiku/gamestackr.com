/**
 * Tests HomeRoute — branches (empty state quand rowOrder vide).
 */

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import HomeRoute from "@/routes/home";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

describe("HomeRoute — branches", () => {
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
