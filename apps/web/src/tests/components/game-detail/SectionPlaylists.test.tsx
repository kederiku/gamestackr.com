import { queryKeys } from "@gamestackr/api-client";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { SectionPlaylists } from "@/components/game-detail/SectionPlaylists";
import { server } from "../../msw/server";
import { renderRoute, withQueryClientAndRouter } from "../../utils";

describe("SectionPlaylists", () => {
  it("affiche un empty state quand aucun Let's Play (handler MSW retourne [])", async () => {
    render(withQueryClientAndRouter(<SectionPlaylists gameId={1} />));
    expect(screen.getByRole("status", { name: "Chargement des Let's Play" })).toBeVisible();
    await waitFor(() => {
      expect(screen.getByText("Pas encore de Let's Play")).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: "Explorer le catalogue" })).toHaveAttribute(
      "href",
      "/browse",
    );
    expect(screen.queryByRole("button", { name: "Récents" })).toBeNull();
  });
});

it("distingue une panne d'une liste vide et permet de recharger les séries", async () => {
  const user = userEvent.setup();
  server.use(
    http.get("*/v1/playlists/", () => new HttpResponse(null, { status: 500 }), { once: true }),
  );
  render(withQueryClientAndRouter(<SectionPlaylists gameId={1} />));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Impossible de charger les Let's Play",
  );
  await user.click(screen.getByRole("button", { name: "Réessayer" }));
  expect(await screen.findByText("Pas encore de Let's Play")).toBeInTheDocument();
});

it("conserve la liste disponible quand la mise à jour des Let's Play échoue", async () => {
  const url = "*/v1/playlists/";
  const playlist = { id: 7, name: "Aventure", creator: { name: "Zoé", slug: "zoe" }, videos: [] };
  server.use(
    http.get(url, () =>
      HttpResponse.json({ results: [playlist], count: 1, next: null, previous: null }),
    ),
  );
  const { queryClient } = renderRoute([{ path: "/", element: <SectionPlaylists gameId={1} /> }]);
  const heading = await screen.findByRole("heading", { name: "Zoé" });
  server.use(http.get(url, () => HttpResponse.error()));
  await act(async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.playlists.byGame(1) });
  });
  expect(await screen.findByRole("alert")).toHaveTextContent(/actualiser/i);
  expect(heading).toBeVisible();
});
