/**
 * Tests CreatorHero — eyebrow + h1 + CTA YouTube conditionnel.
 *
 * Note : les stats (playlists/vidéos/durée/jeux) sont désormais dans le
 * composant frère `CreatorStatBanner` et testées séparément.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CreatorHero } from "@/components/creator/CreatorHero";
import { withQueryClientAndRouter } from "../../utils";

describe("CreatorHero — identité + CTA", () => {
  it("affiche l'eyebrow + nom + CTA YouTube quand channel_url présent", () => {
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
    expect(screen.getByText(/^Creator$/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Squeezie", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /chaîne youtube/i })).toHaveAttribute(
      "href",
      "https://yt",
    );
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
