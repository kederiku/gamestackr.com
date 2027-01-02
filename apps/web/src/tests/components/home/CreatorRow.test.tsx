import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { CreatorRowContent } from "@/components/home/CreatorRow";
import { server } from "../../msw/server";
import { renderRoute } from "../../utils";

function fakePlaylistRow(id: number) {
  return {
    id,
    name: `Playlist ${id}`,
    first_video_youtube_id: `yt${id}`,
    game: {
      id,
      name: `Game ${id}`,
      slug: `game-${id}`,
      assets: [],
      first_release_year: 2020,
      category: "MAIN_GAME",
      genres: [],
      franchises: [],
      tags: [],
      platforms: [],
      companies: [],
      releases: [],
      age_ratings: [],
      external_links: [],
      children: [],
      included_games: [],
      part_of_collections: [],
      playlists_count: 1,
      total_playlists_duration_seconds: 0,
      parent_game: null,
      created_at: "2026-01-01T00:00:00Z",
    },
  };
}

describe("CreatorRow", () => {
  it("regroupe le profil dans l’en-tête et commence directement par un jeu", async () => {
    const rows = Array.from({ length: 15 }, (_, i) => fakePlaylistRow(i + 1));
    server.use(http.get("*/v1/creators/alice/row-playlists/", () => HttpResponse.json(rows)));
    renderRoute([
      {
        path: "/",
        element: <CreatorRowContent slug="alice" title="Alice" avatarUrl="/alice.jpg" />,
      },
    ]);
    const list = await screen.findByRole("list", { name: "Let's Play de Alice" });
    expect.soft(list.closest(".page-shell")).toBeNull();
    const covers = list.querySelectorAll<HTMLImageElement>('img[src^="/art/cover-"]');
    expect.soft(covers).toHaveLength(8);
    expect.soft(covers.item(0).sizes).toContain("132px");
    const heading = screen.getByRole("heading", { name: "Alice", level: 2 });
    const profile = screen.getByRole("link", { name: /Alice.*Voir le créateur/i });
    expect(profile).toContainElement(heading);
    expect(profile).toHaveAttribute("href", "/creators/alice");
    expect(screen.getAllByText("Alice")).toHaveLength(1);
    const links = within(list).getAllByRole("link", { name: /regarder le let's play/i });
    expect(links).toHaveLength(15);
    expect(links[0]).toHaveAttribute("href", "/playlists/1/videos/yt1");
    expect(screen.getAllByRole("link")).toEqual([profile, ...links]);
    const avatar = profile.querySelector("img");
    expect(avatar).toHaveAttribute("src", "/alice.jpg");
    expect(within(profile).queryByRole("img")).toBeNull();
    if (avatar) fireEvent.error(avatar);
    expect(within(profile).getByText("A")).toBeVisible();
    expect(links[0]).toBeVisible();
  });

  it("collapse complètement (null) quand moins de 10 playlists", async () => {
    server.use(
      http.get("*/v1/creators/bob/row-playlists/", () =>
        HttpResponse.json([fakePlaylistRow(1), fakePlaylistRow(2)]),
      ),
    );
    const { container } = renderRoute([
      { path: "/", element: <CreatorRowContent slug="bob" title="Bob" /> },
    ]);
    // Pendant le loading le composant rend la section header — on attend
    // la fin du fetch pour que `data.length < MIN_PLAYLISTS` fasse return null.
    await waitFor(() => {
      expect(container.querySelector("section")).toBeNull();
    });
  });

  it("ignore les playlists sans first_video_youtube_id", async () => {
    const rows = [
      ...Array.from({ length: 10 }, (_, i) => fakePlaylistRow(i + 1)),
      { ...fakePlaylistRow(99), first_video_youtube_id: null },
    ];
    server.use(http.get("*/v1/creators/carol/row-playlists/", () => HttpResponse.json(rows)));
    renderRoute([{ path: "/", element: <CreatorRowContent slug="carol" title="Carol" /> }]);
    // waitFor sur le nombre exact de cards — le rendu inclut une phase de
    // loading (data=undefined → 0 links) avant que la donnée arrive.
    await waitFor(() => {
      const lpLinks = screen.queryAllByRole("link", { name: /regarder le let's play/i });
      expect(lpLinks).toHaveLength(10);
    });
  });

  it("affiche le playlistsCount réel (pas la taille du sample)", async () => {
    const rows = Array.from({ length: 15 }, (_, i) => fakePlaylistRow(i + 1));
    server.use(http.get("*/v1/creators/dan/row-playlists/", () => HttpResponse.json(rows)));
    renderRoute([
      {
        path: "/",
        element: <CreatorRowContent slug="dan" title="Dan" playlistsCount={42} />,
      },
    ]);
    await waitFor(() => {
      const lpLinks = screen.queryAllByRole("link", { name: /regarder le let's play/i });
      expect(lpLinks).toHaveLength(15);
    });
    const profile = screen.getByRole("link", { name: /Dan.*Voir le créateur/i });
    expect(within(profile).getByText("42 Let's Plays")).toBeVisible();
    expect(screen.queryByText(/^42$/)).toBeNull();
    expect(screen.queryByText(/15 let's plays/i)).toBeNull();
  });

  it("a une flèche 'Suivant' navigable au clavier", async () => {
    const rows = Array.from({ length: 15 }, (_, i) => fakePlaylistRow(i + 1));
    server.use(http.get("*/v1/creators/eve/row-playlists/", () => HttpResponse.json(rows)));
    renderRoute([{ path: "/", element: <CreatorRowContent slug="eve" title="Eve" /> }]);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /suivant/i })).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /précédent/i })).toBeInTheDocument();
  });
});
