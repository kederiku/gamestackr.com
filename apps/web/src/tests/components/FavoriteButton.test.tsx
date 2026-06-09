/** Tests FavoriteButton — toggle anonyme (localStorage) sans mur de connexion. */

import { fireEvent, render, screen } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { FavoriteButton } from "@/components/FavoriteButton";
import type { FavoriteEntry } from "@/lib/useFavorites";
import { server } from "../msw/server";
import { withQueryClient } from "../utils";

const gameEntry: FavoriteEntry = {
  type: "game",
  targetId: 5,
  addedAt: "",
  serverId: null,
  game: {
    id: 5,
    slug: "hollow-knight",
    name: "Hollow Knight",
    assets: [],
    first_release_year: 2017,
    category: "MAIN_GAME",
  } as never,
  playlist: null,
};

beforeEach(() => {
  localStorage.clear();
  // Visiteur anonyme → useFavorites bascule sur le path localStorage.
  server.use(http.get("*/v1/me/", () => HttpResponse.json({}, { status: 401 })));
});

describe("FavoriteButton (anonyme)", () => {
  it("toggle : flip du label/aria-pressed + persistance localStorage", async () => {
    render(withQueryClient(<FavoriteButton entry={gameEntry} variant="pill" />));

    const btn = await screen.findByRole("button", { name: "Sauvegarder" });
    expect(btn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(btn);

    const active = await screen.findByRole("button", { name: "Sauvegardé" });
    expect(active).toHaveAttribute("aria-pressed", "true");
    expect(JSON.parse(localStorage.getItem("gamestackr.favorites") ?? "[]")).toHaveLength(1);
  });
});
