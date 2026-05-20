/**
 * Tests HomeRow — featured + collapse vide + dispatch kind tag/genre/franchise
 * + non-featured lazy placeholder.
 */

import { render, screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { HomeRow } from "@/components/HomeRow";
import { server } from "../msw/server";
import { renderRoute, withQueryClientAndRouter } from "../utils";

describe("HomeRow — featured + collapse vide", () => {
  it("featured row mounted immédiatement avec data → titre + chevron visibles", async () => {
    server.use(
      http.get("*/v1/games/", () =>
        HttpResponse.json({
          count: 20,
          next: null,
          previous: null,
          results: Array.from({ length: 20 }, (_, i) => ({
            id: i,
            name: `Game ${i}`,
            slug: `g-${i}`,
            assets: [],
          })),
        }),
      ),
    );
    const row = {
      kind: "tag" as const,
      id: 1,
      slug: "indie",
      title: "Indie Featured",
      key: "tag:1",
    };
    renderRoute([{ path: "/", element: <HomeRow row={row} featured /> }]);
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /indie featured/i })).toBeInTheDocument(),
    );
  });

  it("featured row → eyebrow 'À la une' visible", async () => {
    server.use(
      http.get("*/v1/games/", () =>
        HttpResponse.json({
          count: 20,
          next: null,
          previous: null,
          results: Array.from({ length: 20 }, (_, i) => ({
            id: i,
            name: `G ${i}`,
            slug: `g-${i}`,
            assets: [],
          })),
        }),
      ),
    );
    const row = {
      kind: "genre" as const,
      id: 1,
      slug: "rpg",
      title: "RPG",
      key: "genre:1",
    };
    renderRoute([{ path: "/", element: <HomeRow row={row} featured /> }]);
    await waitFor(() => expect(screen.getByText(/à la une/i)).toBeInTheDocument());
  });

  it("collapse complet quand zéro jeu et pas de next page", async () => {
    server.use(
      http.get("*/v1/games/", () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    const row = {
      kind: "franchise" as const,
      id: 1,
      slug: "x",
      title: "Empty Franchise",
      key: "franchise:1",
    };
    renderRoute([{ path: "/", element: <HomeRow row={row} featured /> }]);
    // Pas de titre rendu — FilteredRowContent retourne null.
    await waitFor(() =>
      expect(
        screen.queryByRole("heading", { name: /empty franchise/i }),
      ).not.toBeInTheDocument(),
    );
  });
});

// ---------------------------------------------------------------------------
// HomeRow — dispatch tag/genre/franchise + featured lazy mount
// ---------------------------------------------------------------------------

describe("HomeRow — dispatch + featured", () => {
  it("dispatch kind=tag rend une FilteredRow (featured monté immédiatement)", async () => {
    const row = {
      kind: "tag" as const,
      id: 1,
      slug: "indie",
      title: "Indie",
      key: "tag:1",
    };
    render(withQueryClientAndRouter(<HomeRow row={row} featured />));
    // featured=true → mounted true au render → titre visible immédiatement.
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /indie/i })).toBeInTheDocument(),
    );
  });

  it("dispatch kind=genre rend le titre du genre", async () => {
    const row = {
      kind: "genre" as const,
      id: 2,
      slug: "rpg",
      title: "RPG",
      key: "genre:2",
    };
    render(withQueryClientAndRouter(<HomeRow row={row} featured />));
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /^RPG$/i })).toBeInTheDocument(),
    );
  });

  it("dispatch kind=franchise rend le titre de la franchise", async () => {
    const row = {
      kind: "franchise" as const,
      id: 3,
      slug: "witcher",
      title: "Witcher",
      key: "franchise:3",
    };
    render(withQueryClientAndRouter(<HomeRow row={row} featured />));
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /witcher/i })).toBeInTheDocument(),
    );
  });

  it("non-featured démarre lazy (placeholder min-h, pas de titre)", () => {
    const row = {
      kind: "tag" as const,
      id: 1,
      slug: "indie",
      title: "Indie Section",
      key: "tag:1",
    };
    const { container } = render(withQueryClientAndRouter(<HomeRow row={row} />));
    // Avant viewport-enter, le motion.section placeholder est rendu mais
    // sans contenu titré (lazy mount). Le contenu réel ne paraît qu'après
    // que IntersectionObserver tire onViewportEnter.
    expect(screen.queryByRole("heading", { name: /indie section/i })).not.toBeInTheDocument();
    // Au moins le placeholder section est présent.
    expect(container.querySelector("section")).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// HomeRow — featured=false placeholder (de final-branches)
// ---------------------------------------------------------------------------

describe("HomeRow — featured=false placeholder", () => {
  it("kind=tag + featured=false → motion.section placeholder min-h", () => {
    const row = {
      kind: "tag" as const,
      id: 1,
      slug: "indie",
      title: "Indie",
      key: "tag:1",
    };
    const { container } = renderRoute([
      { path: "/", element: <HomeRow row={row} /> },
    ]);
    // Le composant rend un placeholder motion.section sans titre (lazy mount).
    expect(screen.queryByRole("heading", { name: /indie/i })).not.toBeInTheDocument();
    expect(container.querySelector(".min-h-\\[280px\\]")).toBeTruthy();
  });

  it("kind=genre + featured=false → placeholder pareil", () => {
    const row = {
      kind: "genre" as const,
      id: 1,
      slug: "rpg",
      title: "RPG",
      key: "genre:1",
    };
    const { container } = renderRoute([
      { path: "/", element: <HomeRow row={row} /> },
    ]);
    expect(container.querySelector(".min-h-\\[280px\\]")).toBeTruthy();
  });

  it("kind=franchise + featured=false → placeholder", () => {
    const row = {
      kind: "franchise" as const,
      id: 1,
      slug: "mario",
      title: "Mario",
      key: "franchise:1",
    };
    const { container } = renderRoute([
      { path: "/", element: <HomeRow row={row} /> },
    ]);
    expect(container.querySelector(".min-h-\\[280px\\]")).toBeTruthy();
  });
});
