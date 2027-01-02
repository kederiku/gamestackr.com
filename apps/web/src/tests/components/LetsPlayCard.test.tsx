/**
 * Tests LetsPlayCard — link target vers le lecteur (pas la fiche jeu),
 * aria-label, branches assets/year/category.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LetsPlayCard } from "@/components/LetsPlayCard";
import { withQueryClientAndRouter } from "../utils";

describe("LetsPlayCard", () => {
  it("link pointe vers /playlists/:id/videos/:youtubeId (pas la fiche jeu)", () => {
    render(
      withQueryClientAndRouter(
        <LetsPlayCard
          slug="hollow-knight"
          name="Hollow Knight"
          assets={[]}
          playlistId={42}
          playlistName="Le défi sans dégâts"
          firstVideoYoutubeId="abc12345678"
        />,
      ),
    );
    const link = screen.getByRole("link", { name: /hollow knight.*défi sans dégâts/i });
    expect(screen.getByText("Le défi sans dégâts")).toBeVisible();
    expect(link.getAttribute("href")).toBe("/playlists/42/videos/abc12345678");
  });

  it("expose un aria-label compréhensible", () => {
    render(
      withQueryClientAndRouter(
        <LetsPlayCard
          slug="x"
          name="Hollow Knight"
          assets={[]}
          playlistId={1}
          firstVideoYoutubeId="yt1"
        />,
      ),
    );
    expect(
      screen.getByRole("link", { name: /regarder le let's play de hollow knight/i }),
    ).toBeInTheDocument();
  });

  it("affiche l'année et la catégorie quand fournis", () => {
    render(
      withQueryClientAndRouter(
        <LetsPlayCard
          slug="x"
          name="Game"
          assets={[]}
          year={2018}
          category="DLC"
          playlistId={5}
          firstVideoYoutubeId="yt5"
        />,
      ),
    );
    expect(screen.getByText("2018")).toBeInTheDocument();
    expect(screen.getByText("DLC")).toBeInTheDocument();
  });

  it("n'affiche pas de strip année si year=null", () => {
    render(
      withQueryClientAndRouter(
        <LetsPlayCard
          slug="x"
          name="No Year"
          assets={[]}
          year={null}
          playlistId={1}
          firstVideoYoutubeId="yt1"
        />,
      ),
    );
    expect(screen.queryByText(/^\d{4}$/)).toBeNull();
  });
});
