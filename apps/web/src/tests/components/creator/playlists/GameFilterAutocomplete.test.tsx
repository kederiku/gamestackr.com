/**
 * Tests GameFilterAutocomplete — autocomplete clavier + reset du highlight
 * quand la liste de suggestions change (M6).
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { GameFilterAutocomplete } from "@/components/creator/playlists/GameFilterAutocomplete";

const games = [
  { id: 1, name: "Hollow Knight", slug: "hollow-knight" },
  { id: 2, name: "Hades", slug: "hades" },
  { id: 3, name: "Celeste", slug: "celeste" },
];

describe("GameFilterAutocomplete — interactions de base", () => {
  it("affiche des suggestions filtrées en tapant", async () => {
    const user = userEvent.setup();
    render(<GameFilterAutocomplete games={games} value={null} onChange={vi.fn()} />);
    const input = screen.getByRole("searchbox", { name: /filtrer les playlists par jeu/i });
    await user.type(input, "ha");
    expect(await screen.findByRole("listbox", { name: /jeux du créateur/i })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /hades/i })).toBeInTheDocument();
  });

  it("Enter sans sélection clavier choisit le 1er match", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<GameFilterAutocomplete games={games} value={null} onChange={onChange} />);
    const input = screen.getByRole("searchbox", { name: /filtrer les playlists par jeu/i });
    await user.type(input, "ho");
    await screen.findByRole("option", { name: /hollow knight/i });
    await user.keyboard("{Enter}");
    expect(onChange).toHaveBeenCalledWith(1);
  });
});

describe("GameFilterAutocomplete — reset highlight quand suggestions change (M6)", () => {
  it("réinitialise le highlight quand la liste rétrécit (Enter ne sélectionne pas un index disparu)", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<GameFilterAutocomplete games={games} value={null} onChange={onChange} />);
    const input = screen.getByRole("searchbox", { name: /filtrer les playlists par jeu/i });

    // "h" → 2 matchs (Hollow Knight, Hades). On surligne le 2e via ↓↓.
    await user.type(input, "h");
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(2));
    await user.keyboard("{ArrowDown}{ArrowDown}");
    // highlightedIdx = 1 (Hades) → aria-activedescendant pointe l'option 1.
    await waitFor(() => expect(input.getAttribute("aria-activedescendant")).toMatch(/option-1$/));

    // Affiner "ha" → 1 seul match (Hades). Le highlight doit retomber à -1,
    // donc plus d'aria-activedescendant fantôme sur un index disparu.
    await user.type(input, "a");
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(1));
    expect(input.getAttribute("aria-activedescendant")).toBeNull();

    // Enter sans nouvelle nav clavier → fallback 1er match = Hades (id 2),
    // jamais l'ancien index 1 obsolète.
    await user.keyboard("{Enter}");
    expect(onChange).toHaveBeenCalledWith(2);
    expect(onChange).not.toHaveBeenCalledWith(1);
  });
});
