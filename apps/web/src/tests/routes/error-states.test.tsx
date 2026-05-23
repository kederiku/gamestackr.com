/**
 * Tests P1 des états d'erreur — 404, 500, network failure.
 *
 * Le baseline coverage actuel touche les branches "data loaded" mais peu
 * les branches "isError". Ce fichier exerce explicitement les empty states
 * d'erreur sur les routes principales (game, studio, creator, browse).
 * Garantit que l'app dégrade gracieusement (pas de crash, EmptyState
 * cohérent) face aux erreurs serveur ou réseau.
 */

import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import CreatorRoute from "@/routes/creators.$slug";
import GameDetailRoute from "@/routes/games.$slug";
import StudioHubRoute from "@/routes/studios.$slug";
import { mockApiError, mockNetworkError, renderRoute } from "../utils";

describe("Game detail — error states (P1)", () => {
  it("500 sur /v1/games/:slug/ affiche l'EmptyState 'Jeu introuvable'", async () => {
    mockApiError("get", "/v1/games/:slug/", 500);
    renderRoute([{ path: "/games/:slug", Component: GameDetailRoute }], {
      initialEntries: ["/games/hollow-knight"],
    });
    await waitFor(() => expect(screen.getByText(/jeu introuvable/i)).toBeInTheDocument());
  });

  it("Network error sur /v1/games/:slug/ affiche aussi l'EmptyState", async () => {
    mockNetworkError("get", "/v1/games/:slug/");
    renderRoute([{ path: "/games/:slug", Component: GameDetailRoute }], {
      initialEntries: ["/games/hollow-knight"],
    });
    await waitFor(() => expect(screen.getByText(/jeu introuvable/i)).toBeInTheDocument());
  });

  it("404 (route inexistante) affiche l'EmptyState", async () => {
    // Pas de mockApiError → handler default qui renvoie 404 pour slug
    // inexistant (cf. handlers.ts).
    renderRoute([{ path: "/games/:slug", Component: GameDetailRoute }], {
      initialEntries: ["/games/no-such-slug"],
    });
    await waitFor(() => expect(screen.getByText(/jeu introuvable/i)).toBeInTheDocument());
  });
});

describe("Studio detail — error states (P1)", () => {
  it("500 sur /v1/companies/:slug/ affiche 'Studio introuvable'", async () => {
    mockApiError("get", "/v1/companies/:slug/", 500);
    renderRoute([{ path: "/studios/:slug", Component: StudioHubRoute }], {
      initialEntries: ["/studios/team-cherry"],
    });
    await waitFor(() => expect(screen.getByText(/studio introuvable/i)).toBeInTheDocument());
  });

  it("Network error sur /v1/companies/:slug/ affiche aussi l'EmptyState", async () => {
    mockNetworkError("get", "/v1/companies/:slug/");
    renderRoute([{ path: "/studios/:slug", Component: StudioHubRoute }], {
      initialEntries: ["/studios/team-cherry"],
    });
    await waitFor(() => expect(screen.getByText(/studio introuvable/i)).toBeInTheDocument());
  });
});

describe("Creator detail — error states (P1)", () => {
  it("500 sur /v1/creators/:slug/ affiche 'Créateur introuvable'", async () => {
    mockApiError("get", "/v1/creators/:slug/", 500);
    renderRoute([{ path: "/creators/:slug", Component: CreatorRoute }], {
      initialEntries: ["/creators/squeezie"],
    });
    await waitFor(() => expect(screen.getByText(/créateur introuvable/i)).toBeInTheDocument());
  });

  it("Network error sur /v1/creators/:slug/ affiche aussi l'EmptyState", async () => {
    mockNetworkError("get", "/v1/creators/:slug/");
    renderRoute([{ path: "/creators/:slug", Component: CreatorRoute }], {
      initialEntries: ["/creators/squeezie"],
    });
    await waitFor(() => expect(screen.getByText(/créateur introuvable/i)).toBeInTheDocument());
  });
});

describe("Browse list — error states (P1)", () => {
  it("500 sur /v1/games/ NE crash PAS la route (route monte sans erreur)", async () => {
    mockApiError("get", "/v1/games/", 500);
    const { default: BrowseRoute } = await import("@/routes/browse");
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse"],
    });
    // Le header "Catalogue" reste affiché même si la liste fail —
    // route shell tolère l'erreur, l'EmptyState gère le rendu vide.
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /catalogue/i, level: 1 })).toBeInTheDocument(),
    );
  });
});
