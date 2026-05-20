/**
 * Tests HomeRoute — branches (empty state quand rowOrder vide).
 */

import { screen, waitFor } from "@testing-library/react";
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
      () =>
        expect(
          screen.getByText(/catalogue en cours de chargement|aucun jeu/i),
        ).toBeInTheDocument(),
      { timeout: 3000 },
    );
  });
});
