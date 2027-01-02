import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { GameResults } from "@/components/GameResults";
import { buildFakeGame } from "../utils";

it("ne reparcourt pas les jeux quand seule l’interface autour de la grille change", () => {
  const readId = vi.fn((id: number) => id);
  const games = Array.from({ length: 100 }, (_, id) => ({
    ...buildFakeGame({ name: `Jeu ${id}` }),
    slug: `jeu-${id}`,
    get id() {
      return readId(id);
    },
  }));
  const { rerender } = render(<GameResults games={games} />, { wrapper: MemoryRouter });
  expect(readId).toHaveBeenCalled();
  readId.mockClear();
  rerender(<GameResults games={games} />);
  expect(readId).toHaveBeenCalledTimes(0);
  rerender(<GameResults games={games} viewMode="list" />);
  expect(screen.getByRole("heading", { name: "Jeu 99" })).toBeVisible();
});
