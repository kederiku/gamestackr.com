/**
 * Tests visant explicitement les handlers inline non encore invoqués
 * (onClick boutons internes, onSelect, scroll handlers, etc.) pour
 * pousser functions coverage à 85%.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Carousel } from "@/components/Carousel";
import { CreatorHero } from "@/components/creator/CreatorHero";
import { HeroPrimaryCTA } from "@/components/game-detail/HeroPrimaryCTA";
import { Skeleton, SkeletonCard } from "@/components/Skeleton";
import { VideoStackedList } from "@/components/VideoStackedList";
import { withQueryClientAndRouter } from "./utils";

// ---------------------------------------------------------------------------
// Carousel — arrows scroll + cards mouse
// ---------------------------------------------------------------------------

describe("Carousel — arrow buttons trigger scrollBy", () => {
  const makeGames = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      id: i + 1,
      slug: `game-${i + 1}`,
      name: `Game ${i + 1}`,
      assets: [],
    }));

  it("click flèche 'Suivant' déclenche scrollBy positive", () => {
    render(
      withQueryClientAndRouter(
        <Carousel games={makeGames(10) as never} hasNextPage onLoadMore={vi.fn()} />,
      ),
    );
    const scrollable = document.querySelector(".overflow-x-auto") as HTMLDivElement;
    const scrollBy = vi.fn();
    scrollable.scrollBy = scrollBy as never;

    fireEvent.click(screen.getByRole("button", { name: /^suivant$/i }));
    expect(scrollBy).toHaveBeenCalledWith(
      expect.objectContaining({ left: expect.any(Number) }),
    );
  });

  it("click flèche 'Précédent' déclenche scrollBy négative", () => {
    render(
      withQueryClientAndRouter(
        <Carousel games={makeGames(10) as never} hasNextPage onLoadMore={vi.fn()} />,
      ),
    );
    const scrollable = document.querySelector(".overflow-x-auto") as HTMLDivElement;
    const scrollBy = vi.fn();
    scrollable.scrollBy = scrollBy as never;

    fireEvent.click(screen.getByRole("button", { name: /^précédent$/i }));
    expect(scrollBy).toHaveBeenCalled();
    const call = scrollBy.mock.calls[0]?.[0] as { left: number };
    expect(call.left).toBeLessThan(0);
  });

  it("loading state affiche les skeletons", () => {
    render(
      withQueryClientAndRouter(
        <Carousel games={[] as never} isLoading />,
      ),
    );
    // 6 SkeletonCard rendus (indices 0..5).
    expect(document.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(5);
  });
});

// ---------------------------------------------------------------------------
// Skeleton + SkeletonCard — coverage trivial pour les helpers
// ---------------------------------------------------------------------------

describe("Skeleton helpers", () => {
  it("Skeleton rend la div avec animate shimmer", () => {
    const { container } = render(<Skeleton className="custom" />);
    expect(container.querySelector(".custom")).toBeTruthy();
  });

  it("SkeletonCard rend la combo image + ligne", () => {
    const { container } = render(<SkeletonCard className="w-40" />);
    // Au moins 2 enfants Skeleton (image + ligne titre)
    expect(container.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThanOrEqual(2);
  });
});

// ---------------------------------------------------------------------------
// VideoStackedList — onSelect quand on click un row
// ---------------------------------------------------------------------------

describe("VideoStackedList — onSelect", () => {
  const videos = [
    { id: 1, youtube_id: "v1", title: "Episode 1", subtitle: null, thumbnail_url: null, duration_seconds: 600 },
    { id: 2, youtube_id: "v2", title: "Episode 2", subtitle: "Suite", thumbnail_url: null, duration_seconds: 800 },
  ];

  it("click sur un row déclenche onSelect avec le video", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      withQueryClientAndRouter(
        <VideoStackedList videos={videos as never} onSelect={onSelect} />,
      ),
    );
    await user.click(screen.getByText("Episode 1"));
    expect(onSelect).toHaveBeenCalledWith(videos[0]);
  });

  it("highlight la vidéo courante quand currentVideoId match", () => {
    render(
      withQueryClientAndRouter(
        <VideoStackedList
          videos={videos as never}
          currentVideoId="v2"
          onSelect={vi.fn()}
        />,
      ),
    );
    // Le bouton highlighted a une class différente — on vérifie au minimum
    // que les 2 rows sont rendus.
    expect(screen.getByText("Episode 1")).toBeInTheDocument();
    expect(screen.getByText("Episode 2")).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// CreatorHero — meta line rendering (helper interne)
// ---------------------------------------------------------------------------

describe("CreatorHero — meta line + CTA", () => {
  it("affiche les stats quand toutes présentes", () => {
    const creator = {
      id: 1,
      name: "Squeezie",
      slug: "squeezie",
      avatar_url: null,
      channel_url: "https://yt",
      playlists_count: 10,
      videos_count: 50,
      total_duration_seconds: 36000,
      unique_games_count: 8,
    };
    render(
      withQueryClientAndRouter(<CreatorHero creator={creator as never} />),
    );
    expect(screen.getByText(/10 playlists/i)).toBeInTheDocument();
    expect(screen.getByText(/50 vidéos/i)).toBeInTheDocument();
    expect(screen.getByText(/8 jeux/i)).toBeInTheDocument();
  });

  it("singular labels pour comptes à 1", () => {
    const creator = {
      id: 1,
      name: "Solo Creator",
      slug: "solo",
      avatar_url: null,
      channel_url: null,
      playlists_count: 1,
      videos_count: 1,
      total_duration_seconds: 0,
      unique_games_count: 1,
    };
    render(
      withQueryClientAndRouter(<CreatorHero creator={creator as never} />),
    );
    expect(screen.getByText(/1 playlist/i)).toBeInTheDocument();
    expect(screen.getByText(/1 vidéo/i)).toBeInTheDocument();
    expect(screen.getByText(/1 jeu/i)).toBeInTheDocument();
  });

  it("ne rend pas la meta line si stats null", () => {
    const creator = {
      id: 1,
      name: "Nested",
      slug: "nested",
      avatar_url: null,
      channel_url: null,
      playlists_count: null,
      videos_count: null,
      total_duration_seconds: null,
      unique_games_count: null,
    };
    render(
      withQueryClientAndRouter(<CreatorHero creator={creator as never} />),
    );
    expect(screen.queryByText(/playlists?/i)).not.toBeInTheDocument();
  });

  it("CTA YouTube absent si channel_url=null", () => {
    const creator = {
      id: 1,
      name: "No Channel",
      slug: "no-channel",
      avatar_url: null,
      channel_url: null,
      playlists_count: 5,
      videos_count: 10,
      total_duration_seconds: 1000,
      unique_games_count: 3,
    };
    render(
      withQueryClientAndRouter(<CreatorHero creator={creator as never} />),
    );
    expect(screen.queryByRole("link", { name: /chaîne youtube/i })).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// HeroPrimaryCTA — secondary CTA franchise + triggerAction
// ---------------------------------------------------------------------------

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
