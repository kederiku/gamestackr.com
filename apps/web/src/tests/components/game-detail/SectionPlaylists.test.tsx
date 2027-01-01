import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { SectionPlaylists } from "@/components/game-detail/SectionPlaylists";
import { server } from "../../msw/server";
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

it("distingue une panne d'une liste vide et permet de recharger les séries", async () => {
  const user = userEvent.setup();
  server.use(
    http.get("*/v1/playlists/", () => new HttpResponse(null, { status: 500 }), { once: true }),
  );
  render(withQueryClientAndRouter(<SectionPlaylists gameId={1} />));
  await user.click(await screen.findByRole("button", { name: "Réessayer" }));
  expect(await screen.findByText("Pas encore de Let's Play")).toBeInTheDocument();
});
