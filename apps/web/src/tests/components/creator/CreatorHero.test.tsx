/**
 * Tests CreatorHero — meta line (stats counts + pluralisation) + CTA YouTube.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CreatorHero } from "@/components/creator/CreatorHero";
import { withQueryClientAndRouter } from "../../utils";

describe("CreatorHero — meta line + CTA", () => {
  it("affiche les stats quand toutes présentes", () => {
    const creator = {
      id: 1,
      name: "Squeezie",
      slug: "squeezie",
      avatar_url: null,
      channel_url: "https://yt",
      playlists_count: 10,
      videos_count: 50,
      total_duration_seconds: 36000,
      unique_games_count: 8,
    };
    render(
      withQueryClientAndRouter(<CreatorHero creator={creator as never} />),
    );
    expect(screen.getByText(/10 playlists/i)).toBeInTheDocument();
    expect(screen.getByText(/50 vidéos/i)).toBeInTheDocument();
    expect(screen.getByText(/8 jeux/i)).toBeInTheDocument();
  });

  it("singular labels pour comptes à 1", () => {
    const creator = {
      id: 1,
      name: "Solo Creator",
      slug: "solo",
      avatar_url: null,
      channel_url: null,
      playlists_count: 1,
      videos_count: 1,
      total_duration_seconds: 0,
      unique_games_count: 1,
    };
    render(
      withQueryClientAndRouter(<CreatorHero creator={creator as never} />),
    );
    expect(screen.getByText(/1 playlist/i)).toBeInTheDocument();
    expect(screen.getByText(/1 vidéo/i)).toBeInTheDocument();
    expect(screen.getByText(/1 jeu/i)).toBeInTheDocument();
  });

  it("ne rend pas la meta line si stats null", () => {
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
    render(
      withQueryClientAndRouter(<CreatorHero creator={creator as never} />),
    );
    expect(screen.queryByText(/playlists?/i)).not.toBeInTheDocument();
  });

  it("CTA YouTube absent si channel_url=null", () => {
    const creator = {
      id: 1,
      name: "No Channel",
      slug: "no-channel",
      avatar_url: null,
      channel_url: null,
      playlists_count: 5,
      videos_count: 10,
      total_duration_seconds: 1000,
      unique_games_count: 3,
    };
    render(
      withQueryClientAndRouter(<CreatorHero creator={creator as never} />),
    );
    expect(screen.queryByRole("link", { name: /chaîne youtube/i })).not.toBeInTheDocument();
  });
});
