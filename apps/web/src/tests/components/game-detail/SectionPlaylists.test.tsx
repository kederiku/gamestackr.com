/**
 * Tests SectionPlaylists — empty state quand aucun Let's Play (handler MSW vide).
 */

import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SectionPlaylists } from "@/components/game-detail/SectionPlaylists";
import { withQueryClientAndRouter } from "../../utils";

describe("SectionPlaylists", () => {
  it("affiche un empty state quand aucun Let's Play (handler MSW retourne [])", async () => {
    render(withQueryClientAndRouter(<SectionPlaylists gameId={1} />));
    await waitFor(() => {
      expect(screen.getByText("Pas encore de Let's Play")).toBeInTheDocument();
    });
    expect(screen.getByText(/Aucun créateur n'a partagé de Let's Play/i)).toBeInTheDocument();
  });
});
