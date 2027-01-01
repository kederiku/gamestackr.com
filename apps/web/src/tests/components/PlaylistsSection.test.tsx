import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { PlaylistsSection } from "@/components/PlaylistsSection";
import { buildFakeCreator, buildFakeGame, withQueryClientAndRouter } from "../utils";

const first = {
  id: 1,
  name: "Aventure",
  created_at: "2026-01-01",
  updated_at: "2026-01-01",
  creator: buildFakeCreator({ name: "Alice" }),
  game: buildFakeGame(),
  videos_count: 0,
  videos_total_seconds: 0,
  videos: [],
};

it("indique le tri sélectionné et change l’ordre au clavier", async () => {
  const user = userEvent.setup();
  const second = {
    ...first,
    id: 2,
    name: "Voyage",
    created_at: "2026-02-01",
    creator: buildFakeCreator({ id: 2, name: "Zoé", slug: "zoe" }),
  };
  render(withQueryClientAndRouter(<PlaylistsSection playlists={[first, second]} />));
  const recent = screen.getByRole("button", { name: "Récents" });
  expect(recent).toHaveAttribute("aria-pressed", "true");
  expect(screen.getAllByRole("heading")[0]).toHaveTextContent("Zoé");
  recent.focus();
  await user.keyboard("{ArrowRight}");
  expect(screen.getByRole("button", { name: "A → Z" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getAllByRole("heading")[0]).toHaveTextContent("Alice");
});

it("omet les commandes de tri pour une seule playlist", () => {
  render(withQueryClientAndRouter(<PlaylistsSection playlists={[first]} />));
  expect(screen.getByText("Aventure")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Récents" })).toBeNull();
});
