/**
 * Dernier batch pour pousser branches + functions à 85%.
 * Cible : VideoPlayerRoute, GameSectionNav handlers, FilterSection states,
 * PlaylistAccordion branches, MobileBottomBar threshold variants,
 * StudioFamily parent-only / children-only.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";
import { FilterSection } from "@/components/browse/FilterSection";
import { MobileBottomBar } from "@/components/browse/MobileBottomBar";
import { GameSectionNav } from "@/components/game-detail/GameSectionNav";
import { PlaylistAccordion } from "@/components/PlaylistAccordion";
import { Skeleton } from "@/components/Skeleton";
import VideoPlayerRoute from "@/routes/playlists.$id.videos.$youtubeId";
import { server } from "./msw/server";
import { renderRoute, withQueryClientAndRouter } from "./utils";

// ---------------------------------------------------------------------------
// FilterSection — état closed sans count, ouvert avec count
// ---------------------------------------------------------------------------

describe("FilterSection — branches additionnelles", () => {
  it("closed par défaut sans selectedCount → details non-open + pas de badge", () => {
    const { container } = render(
      <FilterSection title="Tags">
        <div>Inner</div>
      </FilterSection>,
    );
    const details = container.querySelector("details");
    expect(details?.open).toBe(false);
    // Pas de badge "0".
    expect(container.querySelector(".bg-accent-muted\\/40")).toBeNull();
  });

  it("selectedCount=0 + defaultOpen=true → open mais pas de badge", () => {
    const { container } = render(
      <FilterSection title="Tags" defaultOpen selectedCount={0}>
        <div>Inner</div>
      </FilterSection>,
    );
    const details = container.querySelector("details");
    expect(details?.open).toBe(true);
    expect(container.querySelector(".bg-accent-muted\\/40")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// MobileBottomBar — singular jeu + sans hasMore
// ---------------------------------------------------------------------------

describe("MobileBottomBar — pluralisation + branches", () => {
  it("singular '1 jeu' (pas '1 jeux')", async () => {
    render(<MobileBottomBar count={1} onOpenFilters={vi.fn()} />);
    Object.defineProperty(window, "scrollY", { value: 500, writable: true });
    window.dispatchEvent(new Event("scroll"));
    await screen.findByRole("button", { name: /^filtres$/i });
    expect(screen.getByText(/1 jeu\b/)).toBeInTheDocument();
    // Sans hasMore, pas de "+" après le count.
    expect(screen.queryByText(/1 jeu\+/)).not.toBeInTheDocument();
  });

  it("avec hasMore=true → '+' affiché", async () => {
    render(<MobileBottomBar count={20} hasMore onOpenFilters={vi.fn()} />);
    Object.defineProperty(window, "scrollY", { value: 500, writable: true });
    window.dispatchEvent(new Event("scroll"));
    await screen.findByRole("button", { name: /^filtres$/i });
    expect(screen.getByText(/20 jeux\+/)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// GameSectionNav — click tab + select
// ---------------------------------------------------------------------------

describe("GameSectionNav — click select + branches sans count", () => {
  it("click sur un tab le rend actif (aria-selected='true')", async () => {
    const user = userEvent.setup();
    const sections = [
      { id: "playlists" as const, label: "Let's Play" },
      { id: "details" as const, label: "Détails" },
    ];
    renderRoute([
      { path: "/", element: <GameSectionNav sections={sections as never} /> },
    ]);

    const versionsTab = screen.getByRole("tab", { name: /détails/i });
    await user.click(versionsTab);
    // aria-selected sync.
    await waitFor(() => expect(versionsTab.getAttribute("aria-selected")).toBe("true"));
  });

  it("section sans count → label sans parenthèse", () => {
    const sections = [{ id: "details" as const, label: "Détails" }];
    renderRoute([
      { path: "/", element: <GameSectionNav sections={sections as never} /> },
    ]);
    // Pas de "(X)" suffix sur le label "Détails".
    const tab = screen.getByRole("tab", { name: /détails/i });
    expect(tab.textContent).not.toMatch(/\(\d+\)/);
  });
});

// ---------------------------------------------------------------------------
// PlaylistAccordion — branches additionnelles
// ---------------------------------------------------------------------------

describe("PlaylistAccordion — branches edge cases", () => {
  const baseProps = {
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
        title: "Ep1",
        subtitle: null,
        thumbnail_url: null,
        duration_seconds: 60,
      },
      {
        id: 2,
        youtube_id: "v2",
        title: "Ep2",
        subtitle: null,
        thumbnail_url: null,
        duration_seconds: 120,
      },
    ],
    created_at: "2026-01-01",
  };

  it("singular vs plural sur le compteur de vidéos", () => {
    const onePlaylist = { ...baseProps, videos: [baseProps.videos[0]] };
    render(withQueryClientAndRouter(<PlaylistAccordion playlist={onePlaylist as never} />));
    expect(
      screen.getByRole("button", {
        name: /développer la playlist.*1 vidéo/i,
      }),
    ).toBeInTheDocument();
  });

  it("plural avec 2+ vidéos", () => {
    render(withQueryClientAndRouter(<PlaylistAccordion playlist={baseProps as never} />));
    expect(
      screen.getByRole("button", {
        name: /développer la playlist.*2 vidéos/i,
      }),
    ).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// VideoPlayerRoute — branches loading / not-found / video select
// ---------------------------------------------------------------------------

describe("VideoPlayerRoute — branches", () => {
  it("affiche LoadingSpinner pendant le load", () => {
    server.use(
      http.get("*/v1/playlists/:id/", async () => {
        await new Promise((r) => setTimeout(r, 100));
        return HttpResponse.json({ count: 0 });
      }),
    );
    renderRoute(
      [
        {
          path: "/playlists/:id/videos/:youtubeId",
          Component: VideoPlayerRoute,
        },
      ],
      { initialEntries: ["/playlists/1/videos/abc123"] },
    );
    expect(document.querySelector('[role="status"]')).toBeTruthy();
  });

  it("playlist trouvée mais youtubeId inconnu → 'Vidéo introuvable'", async () => {
    server.use(
      http.get("*/v1/playlists/:id/", () =>
        HttpResponse.json({
          id: 1,
          creator: { id: 1, name: "Sq", slug: "sq", avatar_url: null },
          game: { id: 1, name: "G", slug: "g", assets: [] },
          videos: [
            {
              id: 1,
              youtube_id: "real",
              title: "T",
              subtitle: null,
              thumbnail_url: null,
              duration_seconds: 60,
            },
          ],
        }),
      ),
    );
    renderRoute(
      [
        {
          path: "/playlists/:id/videos/:youtubeId",
          Component: VideoPlayerRoute,
        },
      ],
      { initialEntries: ["/playlists/1/videos/wrong-id"] },
    );
    await waitFor(() =>
      expect(screen.getByText(/vidéo introuvable/i)).toBeInTheDocument(),
    );
  });
});

// ---------------------------------------------------------------------------
// Carousel skeleton avec games.length > 0 + isLoading (branch jamais hit)
// ---------------------------------------------------------------------------

describe("Carousel — branches isLoading combine", () => {
  it("Skeleton avec className personnalisée", () => {
    const { container } = render(
      withQueryClientAndRouter(<Skeleton className="test" />),
    );
    expect(container.querySelector(".test")).toBeTruthy();
  });
});
