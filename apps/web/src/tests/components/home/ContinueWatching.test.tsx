/**
 * Tests ContinueWatching — empty, rendu, bouton remove.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ContinueWatching } from "@/components/home/ContinueWatching";
import type { ContinueWatchingEntry } from "@/watch/useContinueWatching";
import { server } from "../../msw/server";
import { mockApiError, withQueryClientAndRouter } from "../../utils";

const STORAGE_KEY = "gamestackr.continue-watching";

function buildEntry(overrides: Partial<ContinueWatchingEntry> = {}): ContinueWatchingEntry {
  return {
    videoId: 1,
    youtubeId: "abc123",
    playlistId: 1,
    videoTitle: "Episode 1",
    videoThumbnail: "https://i.ytimg.com/vi/abc123/hqdefault.jpg",
    videoDurationSeconds: 600,
    epNum: 1,
    totalEpisodes: 12,
    gameSlug: "hollow-knight",
    gameName: "Hollow Knight",
    creatorName: "Vykker",
    creatorSlug: "vykker",
    creatorAvatarUrl: null,
    progressSeconds: 0,
    watchedAt: new Date().toISOString(),
    completed: false,
    ...overrides,
  };
}

function seed(entries: ContinueWatchingEntry[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

beforeEach(() => {
  localStorage.clear();
  // Force le path « visiteur anonyme » du hook unifié — sans 401 sur /v1/me/,
  // les handlers MSW retournent un user mocké et `useContinueWatching` bascule
  // sur l'implémentation API (qui demanderait d'autres mocks).
  mockApiError("get", "/v1/me/", 401);
});

afterEach(() => {
  localStorage.clear();
});

describe("ContinueWatching", () => {
  it("annonce le chargement du compte sans intercaler une rangée si sa liste est vide", async () => {
    let finish: (() => void) | undefined;
    const loading = new Promise<void>((done) => {
      finish = done;
    });
    server.use(
      http.get("*/v1/me/", () => HttpResponse.json({ id: 1 })),
      http.get("*/v1/me/watch-sessions/continue/", async () => {
        await loading;
        return HttpResponse.json([]);
      }),
    );
    const { container } = render(withQueryClientAndRouter(<ContinueWatching />));
    const status = await screen.findByRole("status", { name: "Chargement des vidéos en cours" });
    finish?.();
    expect(status).toHaveClass("sr-only");
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it("permet toujours de réessayer si l’historique du compte est inaccessible", async () => {
    server.use(
      http.get("*/v1/me/", () => HttpResponse.json({ id: 1 })),
      http.get("*/v1/me/watch-sessions/continue/", () => new HttpResponse(null, { status: 503 }), {
        once: true,
      }),
    );
    const { container } = render(withQueryClientAndRouter(<ContinueWatching />));
    expect(await screen.findByRole("alert")).toHaveTextContent("Impossible de charger tes vidéos");
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it("ne rend rien quand l'historique est vide", () => {
    const { container } = render(withQueryClientAndRouter(<ContinueWatching />));
    expect(container.firstChild).toBeNull();
  });

  it("affiche les cartes du navigateur après confirmation du mode visiteur", async () => {
    seed([
      buildEntry({
        youtubeId: "a",
        playlistId: 1,
        gameName: "Hollow Knight",
        epNum: 3,
        progressSeconds: 150,
      }),
      buildEntry({ youtubeId: "b", playlistId: 2, gameName: "Celeste", epNum: 1 }),
    ]);
    render(withQueryClientAndRouter(<ContinueWatching />));
    expect(screen.queryByText("Hollow Knight")).toBeNull();
    expect(await screen.findByText("Hollow Knight")).toBeInTheDocument();
    expect(screen.getByText("Celeste")).toBeInTheDocument();
    expect(screen.getByText("EP 03")).toBeInTheDocument();
    // 150 / 600 = 25%
    expect(screen.getByText(/25% · Reprendre/)).toBeInTheDocument();
  });

  it("le lien d'une card pointe vers le lecteur /playlists/:id/videos/:youtubeId", async () => {
    seed([buildEntry({ youtubeId: "abc123", playlistId: 42 })]);
    render(withQueryClientAndRouter(<ContinueWatching />));
    const link = await screen.findByRole("link", { name: /Hollow Knight/ });
    expect(link.getAttribute("href")).toBe("/playlists/42/videos/abc123");
  });

  it("le menu kebab > Retirer enlève la card sans naviguer", async () => {
    seed([
      buildEntry({ youtubeId: "a", playlistId: 1, gameName: "Hollow Knight" }),
      buildEntry({ youtubeId: "b", playlistId: 2, gameName: "Celeste" }),
    ]);
    render(withQueryClientAndRouter(<ContinueWatching />));
    // Ouvre le menu kebab de la card Hollow Knight.
    const menuBtn = await screen.findByRole("button", {
      name: /Plus d'actions pour Hollow Knight/,
    });
    fireEvent.click(menuBtn);
    // Clique sur l'item « Retirer de la liste » dans le dropdown.
    const removeItem = screen.getByRole("menuitem", { name: /Retirer de la liste/ });
    fireEvent.click(removeItem);
    expect(screen.queryByText("Hollow Knight")).not.toBeInTheDocument();
    expect(screen.getByText("Celeste")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Celeste/ })).toHaveFocus();
  });

  it("distingue deux reprises du même jeu et rejoint la rangée suivante après le dernier retrait", async () => {
    const user = userEvent.setup();
    seed([
      buildEntry({ youtubeId: "a", playlistId: 1, creatorName: "Anna", epNum: 2 }),
      buildEntry({ youtubeId: "b", playlistId: 2, creatorName: "Luc", epNum: 4 }),
    ]);
    render(
      withQueryClientAndRouter(
        <>
          <ContinueWatching />
          <section aria-hidden="true" />
          <section>
            <a href="/browse">Derniers jeux ajoutés</a>
          </section>
        </>,
      ),
    );
    const first = await screen.findByRole("button", { name: /Hollow Knight.*Anna.*épisode 2/ });
    const last = screen.getByRole("button", { name: /Hollow Knight.*Luc.*épisode 4/ });
    last.focus();
    await user.keyboard("{ArrowUp}{Enter}");
    expect(screen.getByRole("link", { name: /Anna/ })).toHaveFocus();
    await user.tab();
    expect(first).toHaveFocus();
    await user.keyboard("{ArrowUp}{Enter}");
    expect(screen.getByRole("link", { name: "Derniers jeux ajoutés" })).toHaveFocus();
  });

  it("le menu kebab > Recommencer reset la progress et navigue vers le lecteur", async () => {
    seed([
      buildEntry({
        youtubeId: "a",
        playlistId: 7,
        gameName: "Hollow Knight",
        progressSeconds: 300,
      }),
    ]);
    render(withQueryClientAndRouter(<ContinueWatching />));
    const menuBtn = await screen.findByRole("button", {
      name: /Plus d'actions pour Hollow Knight/,
    });
    fireEvent.click(menuBtn);
    const resetItem = screen.getByRole("menuitem", { name: /Recommencer du début/ });
    fireEvent.click(resetItem);
    // Côté local : la progress passe à 0 — donc le pourcentage affiché
    // côté card devient 0% (la section est encore là, juste réinitialisée).
    // Note : ce test couvre uniquement le path local (mockApiError force /v1/me/
    // à 401 dans beforeEach). La navigation est testée via les routes
    // d'intégration.
    expect(screen.getByText(/0% · Reprendre/)).toBeInTheDocument();
  });

  it("ne garde que l'épisode le plus élevé par playlist (dédoublonnage)", async () => {
    // Une seule playlist (id=1) avec 3 épisodes en cours — on ne doit voir
    // que celui avec le `epNum` max (EP 05).
    seed([
      buildEntry({ youtubeId: "a", playlistId: 1, epNum: 3, gameName: "Hollow Knight" }),
      buildEntry({ youtubeId: "b", playlistId: 1, epNum: 5, gameName: "Hollow Knight" }),
      buildEntry({ youtubeId: "c", playlistId: 1, epNum: 1, gameName: "Hollow Knight" }),
      // Autre playlist : indépendante du dédoublonnage.
      buildEntry({ youtubeId: "d", playlistId: 2, epNum: 2, gameName: "Celeste" }),
    ]);
    render(withQueryClientAndRouter(<ContinueWatching />));
    // 2 cards visibles : EP 05 de Hollow Knight + EP 02 de Celeste.
    expect(await screen.findByText("EP 05")).toBeInTheDocument();
    expect(screen.getByText("EP 02")).toBeInTheDocument();
    expect(screen.queryByText("EP 03")).not.toBeInTheDocument();
    expect(screen.queryByText("EP 01")).not.toBeInTheDocument();
  });

  it("affiche un compteur du nombre d'épisodes (après dédoublonnage par playlist)", async () => {
    // 3 playlists distinctes → 3 cards visibles.
    seed([
      buildEntry({ youtubeId: "a", playlistId: 1 }),
      buildEntry({ youtubeId: "b", playlistId: 2 }),
      buildEntry({ youtubeId: "c", playlistId: 3 }),
    ]);
    render(withQueryClientAndRouter(<ContinueWatching />));
    expect(await screen.findByText("3")).toBeInTheDocument();
  });
});
