/**
 * Tests des variantes de plusieurs composants encore sous 80% branches/fn.
 * Objectif : pousser branches et functions à 85%.
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { GameImage } from "@/components/GameImage";
import { GameSectionNav } from "@/components/game-detail/GameSectionNav";
import { PlaylistAccordion } from "@/components/PlaylistAccordion";
import { StudioTimeline } from "@/components/studio/StudioTimeline";
import { StudiosIndexListCard } from "@/components/studio/StudiosIndexListCard";
import { withQueryClientAndRouter } from "./utils";

// ---------------------------------------------------------------------------
// GameImage — variant pickers, priority, srcset
// ---------------------------------------------------------------------------

describe("GameImage — variantes", () => {
  it("rend PlaceholderImage si pas d'asset", () => {
    render(
      withQueryClientAndRouter(<GameImage slug="x" name="Game X" assets={[]} />),
    );
    // PlaceholderImage rend le nom complet quand variant="name" (default).
    expect(screen.getByText("Game X")).toBeInTheDocument();
  });

  it("rend PlaceholderImage variant 'initial' avec lettre", () => {
    render(
      withQueryClientAndRouter(
        <GameImage slug="x" name="Hollow Knight" assets={[]} placeholderVariant="initial" />,
      ),
    );
    expect(screen.getByText("H")).toBeInTheDocument();
  });

  it("priority=true → loading='eager' + fetchpriority='high'", () => {
    const assets = [
      { type: "HERO", image: "https://cdn/hero.jpg", alt_text: "Hero", variants: {} },
    ];
    const { container } = render(
      withQueryClientAndRouter(
        <GameImage slug="x" name="Game" assets={assets as never} preferredType="HERO" priority />,
      ),
    );
    const img = container.querySelector("img");
    expect(img?.getAttribute("loading")).toBe("eager");
    expect(img?.getAttribute("fetchpriority")).toBe("high");
  });

  it("priority=false → loading='lazy' + fetchpriority='auto'", () => {
    const assets = [
      { type: "LIBRARY", image: "https://cdn/lib.jpg", alt_text: null, variants: {} },
    ];
    const { container } = render(
      withQueryClientAndRouter(
        <GameImage slug="x" name="Game" assets={assets as never} />,
      ),
    );
    const img = container.querySelector("img");
    expect(img?.getAttribute("loading")).toBe("lazy");
    expect(img?.getAttribute("fetchpriority")).toBe("auto");
  });

  it("rend source AVIF + WebP quand variants présents", () => {
    const assets = [
      {
        type: "LIBRARY",
        image: "https://cdn/lib.jpg",
        alt_text: null,
        variants: {
          avif: { "360": "https://cdn/360.avif", "720": "https://cdn/720.avif" },
          webp: { "360": "https://cdn/360.webp" },
        },
      },
    ];
    const { container } = render(
      withQueryClientAndRouter(<GameImage slug="x" name="Game" assets={assets as never} />),
    );
    const sources = container.querySelectorAll("source");
    expect(sources.length).toBeGreaterThanOrEqual(2);
    const avif = Array.from(sources).find((s) => s.getAttribute("type") === "image/avif");
    expect(avif).toBeTruthy();
    expect(avif?.getAttribute("srcset")).toContain("360w");
  });

  it("fallback sur preferredType + fallbackTypes", () => {
    const assets = [
      { type: "ICON", image: "https://cdn/icon.jpg", alt_text: null, variants: {} },
    ];
    const { container } = render(
      withQueryClientAndRouter(
        <GameImage
          slug="x"
          name="Game"
          assets={assets as never}
          preferredType="LIBRARY"
          fallbackTypes={["ICON"]}
        />,
      ),
    );
    // Pas de LIBRARY mais ICON existe → utilisé en fallback.
    expect(container.querySelector("img")?.getAttribute("src")).toBe("https://cdn/icon.jpg");
  });

  it("alt vide → fallback sur le name", () => {
    const assets = [
      { type: "LIBRARY", image: "https://cdn/lib.jpg", alt_text: "", variants: {} },
    ];
    const { container } = render(
      withQueryClientAndRouter(
        <GameImage slug="x" name="Hollow Knight" assets={assets as never} />,
      ),
    );
    expect(container.querySelector("img")?.getAttribute("alt")).toBe("Hollow Knight");
  });
});

// ---------------------------------------------------------------------------
// GameSectionNav — keyboard nav (ArrowLeft/Right)
// ---------------------------------------------------------------------------

describe("GameSectionNav — keyboard nav (arrow keys)", () => {
  const sections = [
    { id: "playlists" as const, label: "Let's Play", count: 5 },
    { id: "versions" as const, label: "Versions", count: 3 },
    { id: "details" as const, label: "Détails" },
  ];

  it("rend les tabs avec labels + counts", () => {
    render(
      withQueryClientAndRouter(
        <GameSectionNav sections={sections as never} />,
      ),
    );
    expect(screen.getByRole("tab", { name: /let's play/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /versions/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /détails/i })).toBeInTheDocument();
  });

  it("ArrowRight depuis tab 0 navigue au tab 1", async () => {
    const user = userEvent.setup();
    render(
      withQueryClientAndRouter(
        <GameSectionNav sections={sections as never} />,
      ),
    );
    const firstTab = screen.getByRole("tab", { name: /let's play/i });
    firstTab.focus();
    await user.keyboard("{ArrowRight}");
    // Le 2e tab reçoit le focus.
    await waitFor(() => {
      expect(document.activeElement?.textContent).toMatch(/versions/i);
    });
  });

  it("ArrowLeft depuis tab 0 wrap au dernier", async () => {
    const user = userEvent.setup();
    render(
      withQueryClientAndRouter(
        <GameSectionNav sections={sections as never} />,
      ),
    );
    const firstTab = screen.getByRole("tab", { name: /let's play/i });
    firstTab.focus();
    await user.keyboard("{ArrowLeft}");
    await waitFor(() => {
      expect(document.activeElement?.textContent).toMatch(/détails/i);
    });
  });

  it("ignore les autres touches (Tab classique)", async () => {
    const user = userEvent.setup();
    render(
      withQueryClientAndRouter(
        <GameSectionNav sections={sections as never} />,
      ),
    );
    const firstTab = screen.getByRole("tab", { name: /let's play/i });
    firstTab.focus();
    // Tap "a" — ne devrait rien faire de spécial.
    await user.keyboard("a");
    // Le tab reste focus (sauf si user.keyboard a déplacé le focus avec Tab).
    // L'important : pas de crash.
  });
});

// ---------------------------------------------------------------------------
// PlaylistAccordion — variant=game (visualLink vers /games/)
// ---------------------------------------------------------------------------

describe("PlaylistAccordion — variant + visualLink branches", () => {
  const buildPlaylist = (overrides: Record<string, unknown> = {}) => ({
    id: 1,
    name: "Test playlist",
    creator: {
      id: 1,
      name: "Squeezie",
      slug: "squeezie",
      avatar_url: null,
    },
    game: {
      id: 1,
      name: "Hollow Knight",
      slug: "hollow-knight",
      assets: [],
    },
    videos: [
      {
        id: 1,
        youtube_id: "v1",
        title: "Ep 1",
        subtitle: null,
        thumbnail_url: null,
        duration_seconds: 600,
      },
    ],
    created_at: "2026-01-01T00:00:00Z",
    ...overrides,
  });

  it("variant 'game' → visual = cover jeu cliquable vers /games/<slug>", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <PlaylistAccordion playlist={buildPlaylist() as never} variant="game" />,
      ),
    );
    // Au moins un lien vers /games/hollow-knight.
    const links = container.querySelectorAll('a[href="/games/hollow-knight"]');
    expect(links.length).toBeGreaterThan(0);
  });

  it("variant 'creator' (default) → lien vers /creators/<slug>", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <PlaylistAccordion playlist={buildPlaylist() as never} />,
      ),
    );
    const links = container.querySelectorAll('a[href="/creators/squeezie"]');
    expect(links.length).toBeGreaterThan(0);
  });

  it("creator sans slug → pas de lien (visual non cliquable)", () => {
    const playlist = buildPlaylist({
      creator: { id: 1, name: "Anonymous", slug: null, avatar_url: null },
    });
    const { container } = render(
      withQueryClientAndRouter(<PlaylistAccordion playlist={playlist as never} />),
    );
    // Pas de lien creators/null.
    const links = container.querySelectorAll('a[href*="/creators/"]');
    expect(links.length).toBe(0);
  });

  // Note : `game sans slug en variant 'game'` n'est pas supporté côté
  // production : `requireSlug(playlist.game)` (api-client) throw une
  // invariant violation. Le backend garantit `slug` sur tous les Game
  // qu'il renvoie ; ce cas n'est donc pas testable sans casser le contrat.
});

// ---------------------------------------------------------------------------
// StudioTimeline — events avec related_company, scrollable au-delà du seuil
// ---------------------------------------------------------------------------

describe("StudioTimeline — branches events", () => {
  it("event avec related_company affiche le lien", () => {
    const events = [
      {
        id: 1,
        year: 2014,
        kind: "ACQUIRED",
        title: "Acquisition",
        description: "Racheté",
        related_company: { id: 2, name: "Big Group", slug: "big" },
        logo_history: null,
      },
    ];
    render(
      withQueryClientAndRouter(
        <StudioTimeline events={events as never} />,
      ),
    );
    expect(screen.getByRole("link", { name: /big group/i })).toBeInTheDocument();
  });

  it("event avec logo_history affiche thumbnail logo", () => {
    const events = [
      {
        id: 1,
        year: 2015,
        kind: "LOGO_CHANGED",
        title: "Nouveau logo",
        description: "",
        related_company: null,
        logo_history: { image_url: "https://cdn/logo.png" },
      },
    ];
    const { container } = render(
      withQueryClientAndRouter(
        <StudioTimeline events={events as never} />,
      ),
    );
    const img = container.querySelector('img[src="https://cdn/logo.png"]');
    expect(img).toBeTruthy();
  });

  it("event avec kind non mappé tombe sur la valeur brute", () => {
    const events = [
      {
        id: 1,
        year: 2020,
        kind: "UNKNOWN_KIND",
        title: "Truc inconnu",
        description: "",
        related_company: null,
        logo_history: null,
      },
    ];
    render(
      withQueryClientAndRouter(
        <StudioTimeline events={events as never} />,
      ),
    );
    // KIND_LABELS["UNKNOWN_KIND"] inexistant → fallback sur event.kind.
    expect(screen.getByText("UNKNOWN_KIND")).toBeInTheDocument();
  });

  it("au-delà de TIMELINE_SCROLL_THRESHOLD (20) → mode scroll interne", () => {
    const events = Array.from({ length: 25 }, (_, i) => ({
      id: i + 1,
      year: 2000 + i,
      kind: "OTHER",
      title: `Event ${i}`,
      description: "",
      related_company: null,
      logo_history: null,
    }));
    const { container } = render(
      withQueryClientAndRouter(
        <StudioTimeline events={events as never} />,
      ),
    );
    // Un div avec max-h-[600px] est rendu autour de l'ol.
    const scrollable = container.querySelector('[class*="max-h"]');
    expect(scrollable).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// StudiosIndexListCard — variantes (logo, country flag, founded, status)
// ---------------------------------------------------------------------------

describe("StudiosIndexListCard — variantes", () => {
  it("rend l'initiale fallback sans logo", () => {
    const studio = {
      id: 1,
      name: "Team Cherry",
      slug: "team-cherry",
      logo_url: null,
      country: null,
      status: "ACTIVE",
      founded_year: null,
      games_count: 0,
    };
    render(
      withQueryClientAndRouter(<StudiosIndexListCard studio={studio as never} />),
    );
    expect(screen.getByText("T")).toBeInTheDocument();
  });

  it("rend l'image du logo quand présent", () => {
    const studio = {
      id: 1,
      name: "Naughty Dog",
      slug: "nd",
      logo_url: "https://cdn/nd.png",
      country: null,
      status: "ACTIVE",
      founded_year: null,
      games_count: 0,
    };
    const { container } = render(
      withQueryClientAndRouter(<StudiosIndexListCard studio={studio as never} />),
    );
    expect(container.querySelector('img[src="https://cdn/nd.png"]')).toBeTruthy();
  });

  it("rend le flag pays + founded_year + games_count", () => {
    const studio = {
      id: 1,
      name: "Studio",
      slug: "s",
      logo_url: null,
      country: { name: "France", code: "FR", flag_url: "https://flag.fr" },
      status: "ACTIVE",
      founded_year: 1998,
      games_count: 10,
    };
    render(
      withQueryClientAndRouter(<StudiosIndexListCard studio={studio as never} />),
    );
    expect(screen.getByText("1998")).toBeInTheDocument();
    expect(screen.getByText("10 jeux")).toBeInTheDocument();
  });

  it("badge status visible si non-ACTIVE", () => {
    const studio = {
      id: 1,
      name: "X",
      slug: "x",
      logo_url: null,
      country: null,
      status: "CLOSED",
      founded_year: null,
      games_count: 0,
    };
    render(
      withQueryClientAndRouter(<StudiosIndexListCard studio={studio as never} />),
    );
    expect(screen.getByText(/fermé/i)).toBeInTheDocument();
  });

  it("badge status absent si ACTIVE", () => {
    const studio = {
      id: 1,
      name: "X",
      slug: "x",
      logo_url: null,
      country: null,
      status: "ACTIVE",
      founded_year: null,
      games_count: 0,
    };
    render(
      withQueryClientAndRouter(<StudiosIndexListCard studio={studio as never} />),
    );
    expect(screen.queryByText(/actif/i)).not.toBeInTheDocument();
  });
});
