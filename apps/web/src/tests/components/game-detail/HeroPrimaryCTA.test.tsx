/**
 * Tests HeroPrimaryCTA — pickPrimary branches + secondary CTA (franchise, releases).
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HeroPrimaryCTA } from "@/components/game-detail/HeroPrimaryCTA";
import { withQueryClientAndRouter } from "../../utils";

describe("HeroPrimaryCTA — secondary CTA + actions", () => {
  it("playlists présent + franchise → primaire 'Let's Play' + secondaire 'Franchise'", () => {
    const game = {
      id: 1,
      name: "Test",
      slug: "test",
      category: "MAIN_GAME",
      playlists_count: 3,
      included_games: [],
      releases: [],
      franchises: [{ id: 1, name: "Witcher", slug: "witcher" }],
    };
    render(withQueryClientAndRouter(<HeroPrimaryCTA game={game as never} />));
    expect(screen.getByRole("button", { name: /voir les let's play/i })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /découvrir la franchise/i }),
    ).toBeInTheDocument();
  });

  it("primaire franchise + secondaire null (pas de doublon)", () => {
    const game = {
      id: 1,
      name: "Test",
      slug: "test",
      category: "MAIN_GAME",
      playlists_count: 0,
      included_games: [],
      releases: [],
      franchises: [{ id: 1, name: "Witcher", slug: "witcher" }],
    };
    render(withQueryClientAndRouter(<HeroPrimaryCTA game={game as never} />));
    // 1 seul bouton franchise (le primaire).
    const buttons = screen.getAllByRole("button", { name: /découvrir la franchise/i });
    expect(buttons.length).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// HeroPrimaryCTA — pickPrimary branches (différents scénarios produit)
// ---------------------------------------------------------------------------

describe("HeroPrimaryCTA — pickPrimary branches", () => {
  // biome-ignore lint/suspicious/noExplicitAny: fixture minimale
  const buildGame = (overrides: Record<string, unknown> = {}): any => ({
    id: 1,
    name: "Test",
    slug: "test",
    category: "MAIN_GAME",
    playlists_count: 0,
    included_games: [],
    releases: [],
    franchises: [],
    ...overrides,
  });

  it("COLLECTION avec included_games → 'Explorer les N jeux'", () => {
    const game = buildGame({
      category: "COLLECTION",
      included_games: [
        { id: 1, slug: "a", name: "A" },
        { id: 2, slug: "b", name: "B" },
      ],
    });
    render(withQueryClientAndRouter(<HeroPrimaryCTA game={game} />));
    expect(screen.getByRole("button", { name: /explorer les 2 jeux/i })).toBeInTheDocument();
  });

  it("MAIN_GAME avec playlists → 'Voir les Let's Play'", () => {
    const game = buildGame({ playlists_count: 5 });
    render(withQueryClientAndRouter(<HeroPrimaryCTA game={game} />));
    expect(screen.getByRole("button", { name: /voir les let's play/i })).toBeInTheDocument();
  });

  it("Sans playlists mais avec franchise → 'Découvrir la franchise'", () => {
    const game = buildGame({
      franchises: [{ id: 1, name: "Witcher", slug: "witcher" }],
    });
    render(withQueryClientAndRouter(<HeroPrimaryCTA game={game} />));
    // Au minimum 1 bouton (primaire) avec ce label.
    expect(
      screen.getAllByRole("button", { name: /découvrir la franchise/i }).length,
    ).toBeGreaterThan(0);
  });

  it("Sans playlists ni franchise mais avec releases → 'Voir les versions'", () => {
    const game = buildGame({
      releases: [{ id: 1, platform: { id: 1, name: "PC", abbreviation: "PC" } }],
    });
    render(withQueryClientAndRouter(<HeroPrimaryCTA game={game} />));
    expect(screen.getByRole("button", { name: /voir les versions/i })).toBeInTheDocument();
  });

  it("Game sans aucune signal → null (rien rendu)", () => {
    const { container } = render(
      withQueryClientAndRouter(<HeroPrimaryCTA game={buildGame()} />),
    );
    expect(container.firstChild).toBeNull();
  });
});
