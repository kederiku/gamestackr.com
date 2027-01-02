/**
 * Tests CreatorStatBanner — stats inline avec border-t, graceful empty,
 * format de durée, masquage des stats à 0.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CreatorStatBanner } from "@/components/creator/CreatorStatBanner";

describe("CreatorStatBanner", () => {
  it("met les libellés de chaque compteur au singulier si nécessaire", () => {
    render(
      <CreatorStatBanner
        creator={{
          id: 1,
          name: "Solo",
          channel_url: "",
          playlists_count: 1,
          videos_count: 1,
          unique_games_count: 1,
          total_duration_seconds: 0,
        }}
      />,
    );
    for (const label of ["Playlist", "Vidéo", "Jeu"]) {
      expect(screen.getByText(label)).toBeVisible();
    }
  });

  it("affiche les 4 stats quand toutes > 0", () => {
    const creator = {
      id: 1,
      name: "Squeezie",
      slug: "squeezie",
      avatar_url: null,
      channel_url: null,
      playlists_count: 10,
      videos_count: 50,
      total_duration_seconds: 36000, // 10h
      unique_games_count: 8,
    };
    render(<CreatorStatBanner creator={creator as never} />);
    // Chiffres
    expect(screen.getByText("10")).toBeInTheDocument();
    expect(screen.getByText("50")).toBeInTheDocument();
    expect(screen.getByText("10h")).toBeInTheDocument();
    expect(screen.getByText("8")).toBeInTheDocument();
    // Labels : présents 2x chacun (sr-only `<dt>` + visible `<dd>`
    // aria-hidden) — par design pour l'a11y. On vérifie au moins 1.
    expect(screen.getAllByText("Playlists").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Vidéos").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Durée").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Jeux").length).toBeGreaterThan(0);
  });

  it("formate la durée avec heures + minutes", () => {
    const creator = {
      id: 1,
      name: "X",
      slug: "x",
      avatar_url: null,
      channel_url: null,
      playlists_count: 0,
      videos_count: 0,
      total_duration_seconds: 5400, // 1h 30min
      unique_games_count: 0,
    };
    render(<CreatorStatBanner creator={creator as never} />);
    expect(screen.getByText("1h 30min")).toBeInTheDocument();
  });

  it("masque les stats à 0 individuellement", () => {
    const creator = {
      id: 1,
      name: "X",
      slug: "x",
      avatar_url: null,
      channel_url: null,
      playlists_count: 5,
      videos_count: 0,
      total_duration_seconds: 0,
      unique_games_count: 3,
    };
    render(<CreatorStatBanner creator={creator as never} />);
    expect(screen.getAllByText("Playlists").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Jeux").length).toBeGreaterThan(0);
    expect(screen.queryByText("Vidéos")).not.toBeInTheDocument();
    expect(screen.queryByText("Durée")).not.toBeInTheDocument();
  });

  it("ne rend rien si toutes les stats sont à 0 ou null", () => {
    const creator = {
      id: 1,
      name: "Empty",
      slug: "empty",
      avatar_url: null,
      channel_url: null,
      playlists_count: 0,
      videos_count: 0,
      total_duration_seconds: 0,
      unique_games_count: 0,
    };
    const { container } = render(<CreatorStatBanner creator={creator as never} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("traite les counts null comme 0", () => {
    const creator = {
      id: 1,
      name: "Nested",
      slug: "nested",
      avatar_url: null,
      channel_url: null,
      playlists_count: null,
      videos_count: null,
      total_duration_seconds: null,
      unique_games_count: null,
    };
    const { container } = render(<CreatorStatBanner creator={creator as never} />);
    expect(container).toBeEmptyDOMElement();
  });
});
