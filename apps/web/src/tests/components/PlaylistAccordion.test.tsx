/**
 * Tests P1 du `PlaylistAccordion` — toggle expand/collapse + ARIA disclosure.
 *
 * Le composant ajoute `aria-expanded` + `aria-controls` (cf. Phase 2 a11y).
 * On valide explicitement que ces attributs syncent avec l'état open/closed
 * pour qu'une régression future soit détectée.
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { PlaylistAccordion } from "@/components/PlaylistAccordion";
import { withQueryClientAndRouter } from "../utils";

// Fixture playlist minimale — variant "creator" (default) qui affiche
// l'avatar + nom du créateur dans le header.
const fakePlaylist = {
  id: 42,
  name: "Hollow Knight #1",
  creator: {
    id: 1,
    name: "Squeezie",
    slug: "squeezie",
    avatar_url: null,
  },
  game: {
    id: 1,
    name: "Hollow Knight",
    slug: "hollow-knight",
    assets: [],
  },
  videos: [
    {
      id: 1,
      youtube_id: "vid-001",
      title: "Premier épisode",
      subtitle: "Découverte du monde",
      thumbnail_url: null,
      duration_seconds: 1200,
    },
    {
      id: 2,
      youtube_id: "vid-002",
      title: "Deuxième épisode",
      subtitle: null,
      thumbnail_url: null,
      duration_seconds: 1800,
    },
  ],
  created_at: "2026-01-01T00:00:00Z",
};

describe("PlaylistAccordion — toggle + ARIA disclosure (P1)", () => {
  it("explique l’absence d’épisode sans bouton qui ouvrirait une liste vide", () => {
    const empty = { ...fakePlaylist, videos: [] };
    render(withQueryClientAndRouter(<PlaylistAccordion playlist={empty as never} />));
    expect(screen.getByText("Hollow Knight #1")).toBeVisible();
    expect(screen.getByText("Aucune vidéo pour le moment")).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText(/0 vidéo/)).toBeNull();
  });

  it("ne donne pas de durée quand celle-ci manque", () => {
    const unknown = {
      ...fakePlaylist,
      videos: [{ ...fakePlaylist.videos[0], duration_seconds: 0 }],
    };
    render(withQueryClientAndRouter(<PlaylistAccordion playlist={unknown as never} />));
    expect(screen.getByText("1 vidéo")).toBeVisible();
  });

  it("aria-expanded='false' et content non rendu au mount (fermé par défaut)", () => {
    render(withQueryClientAndRouter(<PlaylistAccordion playlist={fakePlaylist as never} />));

    // Le bouton toggle a aria-expanded="false" au mount.
    const toggle = screen.getByRole("button", {
      name: /développer la playlist hollow knight/i,
    });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.getAttribute("aria-controls")).toBe("playlist-accordion-42");

    // Le content panel (VideoStackedList) n'est PAS rendu quand fermé.
    expect(screen.queryByText("Premier épisode")).not.toBeInTheDocument();
  });

  it("sépare le lien de la fiche du bouton de dépliage", () => {
    render(withQueryClientAndRouter(<PlaylistAccordion playlist={fakePlaylist as never} />));
    const toggle = screen.getByRole("button", { name: /développer la playlist/i });
    expect(toggle.querySelector("a")).toBeNull();
    expect(screen.getAllByRole("link", { name: "Squeezie" })).toHaveLength(1);
    expect(toggle).toHaveAccessibleName(/2 vidéos · 50 min/);
    expect(document.getElementById("playlist-accordion-42")).not.toBeVisible();
  });

  it.each([
    "game",
    "creator",
  ] as const)("variant %s, permet de passer du lien à la liste au clavier et de revenir avec Échap", async (variant) => {
    const user = userEvent.setup();
    render(
      withQueryClientAndRouter(
        <PlaylistAccordion playlist={fakePlaylist as never} variant={variant} />,
      ),
    );
    const toggle = screen.getByRole("button", { name: /développer la playlist/i });
    await user.tab();
    expect(document.activeElement).toHaveAttribute(
      "href",
      variant === "game" ? "/games/hollow-knight" : "/creators/squeezie",
    );
    await user.tab();
    expect(toggle).toHaveFocus();
    await user.keyboard(" ");
    await user.tab();
    const episode = screen.getByRole("link", { name: "Premier épisode" });
    expect(episode).toHaveFocus();
    expect(episode).toHaveAttribute("href", "/playlists/42/videos/vid-001");
    await user.keyboard("{Escape}");
    expect(toggle).toHaveFocus();
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(document.getElementById("playlist-accordion-42")).toHaveAttribute("inert");
    expect(screen.queryByRole("link", { name: "Premier épisode" })).toBeNull();
  });

  it("clic toggle bascule aria-expanded='true' et rend le content", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<PlaylistAccordion playlist={fakePlaylist as never} />));

    await user.click(screen.getByRole("button", { name: /développer la playlist hollow knight/i }));

    // Le label du bouton change ET aria-expanded passe à true.
    await waitFor(() => {
      const expanded = screen.getByRole("button", {
        name: /réduire la playlist hollow knight/i,
      });
      expect(expanded.getAttribute("aria-expanded")).toBe("true");
    });

    // Le content est rendu (premier titre vidéo visible).
    expect(screen.getByText("Premier épisode")).toBeInTheDocument();
    expect(screen.getByText("Deuxième épisode")).toBeInTheDocument();
  });

  it("re-clic referme + aria-expanded revient à false", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<PlaylistAccordion playlist={fakePlaylist as never} />));

    // Open
    await user.click(screen.getByRole("button", { name: /développer la playlist/i }));
    await waitFor(() => expect(screen.getByText("Premier épisode")).toBeInTheDocument());

    // Close
    await user.click(screen.getByRole("button", { name: /réduire la playlist/i }));

    await waitFor(() => {
      const reclosed = screen.getByRole("button", {
        name: /développer la playlist/i,
      });
      expect(reclosed.getAttribute("aria-expanded")).toBe("false");
    });
  });

  it("variant 'game' affiche le nom du jeu dans le header au lieu du créateur", () => {
    render(
      withQueryClientAndRouter(
        <PlaylistAccordion playlist={fakePlaylist as never} variant="game" />,
      ),
    );
    // En variant=game, le headerTitle = playlist.game.name = "Hollow Knight"
    expect(screen.getByRole("heading", { name: /hollow knight/i, level: 3 })).toBeInTheDocument();
  });

  it("compteur singular '1 vidéo' avec 1 seule vidéo", () => {
    const onePlaylist = { ...fakePlaylist, videos: [fakePlaylist.videos[0]] };
    render(withQueryClientAndRouter(<PlaylistAccordion playlist={onePlaylist as never} />));
    expect(
      screen.getByRole("button", {
        name: /développer la playlist.*1 vidéo/i,
      }),
    ).toBeInTheDocument();
  });

  it("compteur plural '2 vidéos' avec 2+ vidéos", () => {
    render(withQueryClientAndRouter(<PlaylistAccordion playlist={fakePlaylist as never} />));
    expect(
      screen.getByRole("button", {
        name: /développer la playlist.*2 vidéos/i,
      }),
    ).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// PlaylistAccordion — variant=game (visualLink vers /games/) + branches creator
// ---------------------------------------------------------------------------

describe("PlaylistAccordion — variant + visualLink branches", () => {
  const buildPlaylist = (overrides: Record<string, unknown> = {}) => ({
    id: 1,
    name: "Test playlist",
    creator: {
      id: 1,
      name: "Squeezie",
      slug: "squeezie",
      avatar_url: null,
    },
    game: {
      id: 1,
      name: "Hollow Knight",
      slug: "hollow-knight",
      assets: [],
    },
    videos: [
      {
        id: 1,
        youtube_id: "v1",
        title: "Ep 1",
        subtitle: null,
        thumbnail_url: null,
        duration_seconds: 600,
      },
    ],
    created_at: "2026-01-01T00:00:00Z",
    ...overrides,
  });

  it("variant 'game' → visual = cover jeu cliquable vers /games/<slug>", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <PlaylistAccordion playlist={buildPlaylist() as never} variant="game" />,
      ),
    );
    // Au moins un lien vers /games/hollow-knight.
    const links = container.querySelectorAll('a[href="/games/hollow-knight"]');
    expect(links.length).toBeGreaterThan(0);
  });

  it("variant 'creator' (default) → lien vers /creators/<slug>", () => {
    const { container } = render(
      withQueryClientAndRouter(<PlaylistAccordion playlist={buildPlaylist() as never} />),
    );
    const links = container.querySelectorAll('a[href="/creators/squeezie"]');
    expect(links.length).toBeGreaterThan(0);
  });

  it("creator sans slug → pas de lien (visual non cliquable)", () => {
    const playlist = buildPlaylist({
      creator: { id: 1, name: "Anonymous", slug: null, avatar_url: null },
    });
    const { container } = render(
      withQueryClientAndRouter(<PlaylistAccordion playlist={playlist as never} />),
    );
    // Pas de lien creators/null.
    const links = container.querySelectorAll('a[href*="/creators/"]');
    expect(links.length).toBe(0);
  });

  // Note : `game sans slug en variant 'game'` n'est pas supporté côté
  // production : `requireSlug(playlist.game)` (api-client) throw une
  // invariant violation. Le backend garantit `slug` sur tous les Game
  // qu'il renvoie ; ce cas n'est donc pas testable sans casser le contrat.
});
