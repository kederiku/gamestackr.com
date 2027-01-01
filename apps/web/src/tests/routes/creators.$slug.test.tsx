import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { expect, it } from "vitest";
import CreatorRoute from "@/routes/creators.$slug";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

const page = {
  count: 1,
  next: null,
  previous: null,
  results: [
    {
      id: 1,
      name: "Premiers pas",
      game: { id: 1, name: "Hollow Knight", slug: "hollow-knight", assets: [] },
      videos: [],
    },
  ],
};

function openCreator() {
  renderRoute([{ path: "/creators/:slug", Component: CreatorRoute }], {
    initialEntries: ["/creators/squeezie"],
  });
}

it("garde le tri et le filtre quand les playlists échouent puis reprend sur place", async () => {
  const user = userEvent.setup();
  server.use(
    http.get("*/v1/playlists/", () => HttpResponse.error(), { once: true }),
    http.get("*/v1/playlists/", () => HttpResponse.json(page)),
  );
  openCreator();
  expect(await screen.findByRole("alert")).toHaveTextContent("Impossible de charger les playlists");
  const sort = screen.getByRole("button", { name: "Récents" });
  const filter = await screen.findByRole("searchbox");
  expect(screen.queryByText("Aucune playlist")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Réessayer" }));
  expect(await screen.findByRole("heading", { name: "Hollow Knight" })).toBeVisible();
  expect(screen.getByRole("heading", { name: /Playlist \(1\)/ })).toBeVisible();
  expect(filter).toBeVisible();
  expect(sort).toBeVisible();
});

it("permet de retirer le filtre après une erreur sans annoncer zéro résultat", async () => {
  const user = userEvent.setup();
  server.use(
    http.get("*/v1/playlists/", ({ request }) =>
      new URL(request.url).searchParams.has("game")
        ? HttpResponse.error()
        : HttpResponse.json(page),
    ),
  );
  openCreator();
  await screen.findByRole("heading", { name: "Hollow Knight" });
  await user.type(await screen.findByRole("searchbox"), "Celeste{Enter}");
  await screen.findByRole("alert");
  expect(screen.queryByText(/· 0 playlist/)).toBeNull();
  expect(screen.getByText("Celeste")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Retirer le filtre" }));
  expect(await screen.findByRole("heading", { name: "Hollow Knight" })).toBeVisible();
  expect(screen.queryByRole("alert")).toBeNull();
});

it("une panne du filtre peut être corrigée sans masquer les playlists", async () => {
  server.use(
    http.get("*/v1/creators/:slug/games/", () => HttpResponse.error(), { once: true }),
    http.get("*/v1/playlists/", () => HttpResponse.json(page)),
  );
  openCreator();
  const heading = await screen.findByRole("heading", { name: "Hollow Knight" });
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Réessayer" }));
  expect(await screen.findByRole("searchbox")).toBeVisible();
  expect(heading).toBeVisible();
});

it("une liste vide sans filtre renvoie au catalogue", async () => {
  openCreator();
  expect(await screen.findByRole("heading", { name: "Aucune playlist" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Explorer le catalogue" })).toHaveAttribute(
    "href",
    "/browse",
  );
});
