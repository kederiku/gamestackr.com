/**
 * Tests HeroPrimaryCTA — pickPrimary branches + secondary CTA (franchise, releases).
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { HeroPrimaryCTA } from "@/components/game-detail/HeroPrimaryCTA";
import { server } from "../../msw/server";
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
    expect(screen.getByRole("button", { name: /découvrir la franchise/i })).toBeInTheDocument();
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

  it("accorde l’action avec le seul jeu inclus", () => {
    const game = buildGame({
      category: "COLLECTION",
      included_games: [{ id: 1, slug: "a", name: "A" }],
    });
    render(withQueryClientAndRouter(<HeroPrimaryCTA game={game} />));
    expect(screen.getByRole("button", { name: "Voir le jeu inclus" })).toBeVisible();
  });

  it("accorde l’action avec le seul Let's Play", () => {
    render(withQueryClientAndRouter(<HeroPrimaryCTA game={buildGame({ playlists_count: 1 })} />));
    expect(screen.getByRole("button", { name: "Voir le Let's Play" })).toBeVisible();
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

  it("Sans playlists ni franchise mais avec une version → 'Voir la version'", () => {
    const game = buildGame({
      releases: [{ id: 1, platform: { id: 1, name: "PC", abbreviation: "PC" } }],
    });
    render(withQueryClientAndRouter(<HeroPrimaryCTA game={game} />));
    expect(screen.getByRole("button", { name: "Voir la version" })).toBeVisible();
  });

  it("Game sans aucun signal → pas de CTA, mais le bouton favori reste rendu", () => {
    // Sauvegarder un jeu ne dépend pas de son contenu : la rangée dégénère
    // en bouton favori seul (plus de retour `null`).
    render(withQueryClientAndRouter(<HeroPrimaryCTA game={buildGame()} />));
    expect(screen.queryByRole("button", { name: /voir|explorer|découvrir/i })).toBeNull();
    expect(screen.getByRole("button", { name: /sauvegarder/i })).toBeInTheDocument();
  });
});

describe("HeroPrimaryCTA — bouton favori (même bouton que le hero home)", () => {
  // biome-ignore lint/suspicious/noExplicitAny: fixture minimale
  const buildGame = (overrides: Record<string, unknown> = {}): any => ({
    id: 42,
    name: "Hollow Knight",
    slug: "hollow-knight",
    category: "MAIN_GAME",
    playlists_count: 3,
    included_games: [],
    releases: [],
    franchises: [],
    genres: [],
    assets: [],
    ...overrides,
  });

  beforeEach(() => {
    window.localStorage.clear();
    // Anonyme : sans ça le handler MSW global répond un user à /v1/me/ et le
    // toggle part sur le chemin API au lieu du localStorage.
    server.use(http.get("*/v1/me/", () => HttpResponse.json(null, { status: 401 })));
  });

  it("rend le bouton favori icon-only à côté du CTA primaire", () => {
    render(withQueryClientAndRouter(<HeroPrimaryCTA game={buildGame()} />));
    const button = screen.getByRole("button", { name: /sauvegarder/i });
    expect(button).toHaveAttribute("aria-pressed", "false");
  });

  it("clic → bascule en « Sauvegardé » (aria-pressed)", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<HeroPrimaryCTA game={buildGame()} />));
    await user.click(screen.getByRole("button", { name: /sauvegarder/i }));
    expect(await screen.findByRole("button", { name: /sauvegardé/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("dérive les plateformes des releases dans le snapshot local", async () => {
    const user = userEvent.setup();
    const game = buildGame({
      releases: [
        { id: 1, platform: { id: 1, name: "PC", abbreviation: "PC" } },
        { id: 2, platform: { id: 2, name: "Switch", abbreviation: "NSW" } },
        { id: 3, platform: { id: 1, name: "PC", abbreviation: "PC" } },
      ],
    });
    render(withQueryClientAndRouter(<HeroPrimaryCTA game={game} />));
    await user.click(screen.getByRole("button", { name: /sauvegarder/i }));
    const stored = JSON.parse(window.localStorage.getItem("gamestackr.favorites") ?? "[]");
    expect(stored).toHaveLength(1);
    expect(stored[0].targetId).toBe(42);
    expect(stored[0].game.platforms).toEqual(["PC", "Switch"]);
  });
});
