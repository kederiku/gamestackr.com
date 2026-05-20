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
import { withQueryClientAndRouter } from "./utils";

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

  it("clic toggle bascule aria-expanded='true' et rend le content", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<PlaylistAccordion playlist={fakePlaylist as never} />));

    await user.click(
      screen.getByRole("button", { name: /développer la playlist hollow knight/i }),
    );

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
    await user.click(
      screen.getByRole("button", { name: /développer la playlist/i }),
    );
    await waitFor(() => expect(screen.getByText("Premier épisode")).toBeInTheDocument());

    // Close
    await user.click(
      screen.getByRole("button", { name: /réduire la playlist/i }),
    );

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
    expect(
      screen.getByRole("heading", { name: /hollow knight/i, level: 3 }),
    ).toBeInTheDocument();
  });
});
