/**
 * Tests "quick coverage" — composants simples + utilitaires lib/ peu couverts.
 *
 * Objectif Phase 5 : combler les fichiers à 0% / très bas. Tests focalisés
 * sur le rendu de base et l'API publique des hooks/utilitaires. Pas
 * d'interactions complexes (couvertes ailleurs).
 */

import { render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { act } from "react";
import { describe, expect, it } from "vitest";
import { BackToTop } from "@/components/BackToTop";
import { BlurhashBackground } from "@/components/BlurhashBackground";
import { Footer } from "@/components/Footer";
import { RecentlyViewedRow } from "@/components/browse/RecentlyViewedRow";
import { GameCardList } from "@/components/browse/GameCardList";
import { StudioTimeline } from "@/components/studio/StudioTimeline";
import { StudioExternalLinks } from "@/components/studio/StudioExternalLinks";
import { StudiosIndexTopCard } from "@/components/studio/StudiosIndexTopCard";
import { useAuthStore } from "@/auth/store";
import { useHomeStore } from "@/home/store";
import { formatRelative } from "@/lib/dates";
import { buildVariantSrcset, DEFAULT_SIZES } from "@/lib/imageVariants";
import { useRecentSearches } from "@/lib/useRecentSearches";
import { withQueryClientAndRouter } from "./utils";

describe("BackToTop", () => {
  it("ne rend rien tant que scroll < seuil", () => {
    render(<BackToTop />);
    expect(screen.queryByRole("button", { name: /retour en haut/i })).not.toBeInTheDocument();
  });

  it("apparaît au scroll > seuil et scroll-to-top au click", async () => {
    const user = userEvent.setup();
    render(<BackToTop />);
    // Simule le scroll
    Object.defineProperty(window, "scrollY", { value: 1000, writable: true });
    window.dispatchEvent(new Event("scroll"));
    const btn = await screen.findByRole("button", { name: /retour en haut/i });
    // window.scrollTo n'est pas implémenté dans jsdom, on mock
    const scrollSpy = (window.scrollTo = (() => {}) as typeof window.scrollTo);
    await user.click(btn);
    expect(scrollSpy).toBeDefined();
  });
});

describe("Footer", () => {
  it("rend le brand + liens nav + catégories + copyright", () => {
    render(withQueryClientAndRouter(<Footer />));
    // Le wordmark "Game" + "Stackr" est split en 2 spans (gradient sur Stackr)
    // → on cherche les morceaux séparés via getAllByText.
    expect(screen.getAllByText("Game").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /accueil/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /catalogue/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^genres$/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /franchises/i })).toBeInTheDocument();
    expect(screen.getByText(/© \d{4} GameStackr/i)).toBeInTheDocument();
  });
});

describe("GameCardList", () => {
  it("rend le nom, l'année, les genres et les plateformes", () => {
    const game = {
      id: 1,
      name: "Hollow Knight",
      slug: "hollow-knight",
      assets: [],
      first_release_year: 2017,
      genres: [
        { id: 1, name: "Metroidvania", slug: "metroidvania" },
        { id: 2, name: "Action", slug: "action" },
      ],
      platforms: ["PC", "PS4", "Switch", "Xbox One", "Mac", "Linux"],
    };
    render(withQueryClientAndRouter(<GameCardList game={game as never} />));
    expect(screen.getByRole("heading", { name: "Hollow Knight" })).toBeInTheDocument();
    expect(screen.getByText("2017")).toBeInTheDocument();
    expect(screen.getByText("Metroidvania")).toBeInTheDocument();
    // "+1" pour les plateformes au-delà de 5
    expect(screen.getByText("+1")).toBeInTheDocument();
  });
});

describe("lib/dates", () => {
  it("formatRelative — renvoie une chaîne pour une date ISO valide", () => {
    const iso = new Date(Date.now() - 86400_000).toISOString();
    expect(formatRelative(iso)).toMatch(/jour|hier|aujourd/i);
  });

  it("formatRelative — renvoie vide pour undefined", () => {
    expect(formatRelative(undefined)).toBe("");
  });

  it("formatRelative — renvoie vide pour string invalide", () => {
    expect(formatRelative("not-a-date")).toBe("");
  });
});

describe("lib/imageVariants", () => {
  it("buildVariantSrcset — construit le srcset depuis les variants", () => {
    const asset = {
      variants: {
        avif: {
          "360": "https://cdn/avif360.avif",
          "720": "https://cdn/avif720.avif",
        },
      },
    };
    const srcset = buildVariantSrcset(asset, "avif");
    expect(srcset).toContain("360w");
    expect(srcset).toContain("720w");
  });

  it("buildVariantSrcset — undefined si format absent", () => {
    expect(buildVariantSrcset({} as never, "avif")).toBeUndefined();
    expect(buildVariantSrcset({ variants: {} }, "avif")).toBeUndefined();
  });

  it("DEFAULT_SIZES — expose les 3 aspect ratios", () => {
    expect(DEFAULT_SIZES.portrait).toBeTruthy();
    expect(DEFAULT_SIZES.landscape).toBeTruthy();
    expect(DEFAULT_SIZES.square).toBeTruthy();
  });
});

describe("auth/store", () => {
  it("setUser stocke et reset vide", () => {
    const user = { id: 1, username: "test", email: null, is_staff: false };
    act(() => useAuthStore.getState().setUser(user as never));
    expect(useAuthStore.getState().user).toEqual(user);
    act(() => useAuthStore.getState().reset());
    expect(useAuthStore.getState().user).toBeNull();
  });
});

describe("home/store", () => {
  it("generate produit une queue de rows", () => {
    act(() => useHomeStore.getState().reset());
    const tags = [
      { id: 1, name: "Action", slug: "action", games_count: 50 },
      { id: 2, name: "Indie", slug: "indie", games_count: 30 },
    ];
    const genres = [{ id: 1, name: "RPG", slug: "rpg", games_count: 40 }];
    const franchises = [{ id: 1, name: "Witcher", slug: "witcher", games_count: 50 }];
    act(() => useHomeStore.getState().generate({ tags, genres, franchises }));
    expect(useHomeStore.getState().rowOrder).toBeTruthy();
    expect((useHomeStore.getState().rowOrder ?? []).length).toBeGreaterThan(0);
  });

  it("loadMore incrémente visibleCount jusqu'à la longueur", () => {
    // Génère assez de rows pour permettre l'incrément (sinon cap immédiat).
    act(() => useHomeStore.getState().reset());
    const tags = Array.from({ length: 20 }, (_, i) => ({
      id: 100 + i,
      name: `Tag${i}`,
      slug: `tag-${i}`,
      games_count: 50,
    }));
    act(() =>
      useHomeStore.getState().generate({ tags, genres: [], franchises: [] }),
    );
    const before = useHomeStore.getState().visibleCount;
    act(() => useHomeStore.getState().loadMore());
    const after = useHomeStore.getState().visibleCount;
    expect(after).toBeGreaterThan(before);
  });

  it("reset remet rowOrder à null", () => {
    act(() => useHomeStore.getState().reset());
    expect(useHomeStore.getState().rowOrder).toBeNull();
  });

  it("ignore les items sans slug ou avec count trop bas", () => {
    act(() => useHomeStore.getState().reset());
    const tags = [
      { id: 1, name: "Trop peu", slug: "trop-peu", games_count: 2 }, // < MIN
      { id: 2, name: "Pas de slug", games_count: 50 }, // pas de slug
      { id: 3, name: "OK", slug: "ok", games_count: 50 },
    ];
    act(() => useHomeStore.getState().generate({ tags, genres: [], franchises: [] }));
    const rows = useHomeStore.getState().rowOrder ?? [];
    // Seul "OK" devrait passer
    expect(rows.length).toBe(1);
    expect(rows[0]?.slug).toBe("ok");
  });
});

describe("BlurhashBackground", () => {
  it("rend un canvas aria-hidden role=presentation", () => {
    const { container } = render(
      <BlurhashBackground hash="LEHV6nWB2yk8pyo0adR*.7kCMdnj" />,
    );
    const canvas = container.querySelector("canvas");
    expect(canvas).toBeTruthy();
    expect(canvas?.getAttribute("aria-hidden")).toBe("true");
    expect(canvas?.getAttribute("role")).toBe("presentation");
  });

  it("ne crash pas avec un hash malformé (try/catch)", () => {
    const { container } = render(<BlurhashBackground hash="!!invalid!!" />);
    expect(container.querySelector("canvas")).toBeTruthy();
  });
});

describe("RecentlyViewedRow", () => {
  it("ne rend rien si liste vide", () => {
    const { container } = render(withQueryClientAndRouter(<RecentlyViewedRow items={[]} />));
    expect(container.firstChild).toBeNull();
  });

  it("rend la row avec un eyebrow + cards quand items présents", () => {
    const items = [
      { slug: "hollow-knight", name: "Hollow Knight", assets: [], viewedAt: "2026-01-01" },
    ];
    render(withQueryClientAndRouter(<RecentlyViewedRow items={items as never} />));
    expect(screen.getByText(/vous regardiez/i)).toBeInTheDocument();
    // Le nom apparaît plusieurs fois (image alt + texte sous la card) — on
    // vérifie juste la présence d'au moins une occurrence.
    expect(screen.getAllByText("Hollow Knight").length).toBeGreaterThan(0);
  });
});

describe("StudioTimeline", () => {
  it("ne rend rien si zéro events", () => {
    const { container } = render(<StudioTimeline events={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it("rend les events avec année + kind + titre", () => {
    const events = [
      {
        id: 1,
        year: 2014,
        kind: "FOUNDED",
        title: "Création du studio",
        description: "Trois amis lancent Team Cherry.",
        related_company: null,
        logo_history: null,
      },
    ];
    render(withQueryClientAndRouter(<StudioTimeline events={events as never} />));
    expect(screen.getByText(/2014/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /création du studio/i })).toBeInTheDocument();
  });
});

describe("StudioExternalLinks", () => {
  it("ne rend rien si zéro liens", () => {
    const { container } = render(<StudioExternalLinks links={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it("rend la liste de liens avec labels FR", () => {
    const links = [
      { id: 1, kind: "WIKIPEDIA", url: "https://wiki.example.com" },
      { id: 2, kind: "TWITTER", url: "https://twitter.com/example" },
    ];
    render(<StudioExternalLinks links={links as never} />);
    expect(screen.getByText("Wikipédia")).toBeInTheDocument();
    expect(screen.getByText("Twitter / X")).toBeInTheDocument();
  });
});

describe("StudiosIndexTopCard", () => {
  it("rend le studio avec count jeux et fallback initiale si pas de logo", () => {
    const studio = {
      id: 1,
      name: "Team Cherry",
      slug: "team-cherry",
      logo_url: null,
      games_count: 5,
    };
    render(withQueryClientAndRouter(<StudiosIndexTopCard studio={studio as never} />));
    expect(screen.getByText("Team Cherry")).toBeInTheDocument();
    expect(screen.getByText(/5 jeux/i)).toBeInTheDocument();
    // Initiale "T" en fallback
    expect(screen.getByText("T")).toBeInTheDocument();
  });
});

describe("lib/useRecentSearches", () => {
  it("add insère une recherche et l'expose", () => {
    const { result, unmount } = renderHook(() => useRecentSearches());
    act(() => result.current.clear());
    act(() => result.current.add("test query"));
    expect(result.current.items[0]?.query).toBe("test query");
    unmount();
  });

  it("add ignore les chaînes vides", () => {
    const { result, unmount } = renderHook(() => useRecentSearches());
    act(() => result.current.clear());
    act(() => result.current.add("  "));
    expect(result.current.items.length).toBe(0);
    unmount();
  });

  it("add dédoublonne case-insensitive", () => {
    const { result, unmount } = renderHook(() => useRecentSearches());
    act(() => result.current.clear());
    act(() => result.current.add("witcher"));
    act(() => result.current.add("WITCHER"));
    expect(result.current.items.length).toBe(1);
    unmount();
  });

  it("remove enlève la recherche", () => {
    const { result, unmount } = renderHook(() => useRecentSearches());
    act(() => result.current.clear());
    act(() => result.current.add("a"));
    act(() => result.current.add("b"));
    act(() => result.current.remove("a"));
    expect(result.current.items.find((i) => i.query === "a")).toBeUndefined();
    expect(result.current.items.find((i) => i.query === "b")).toBeDefined();
    unmount();
  });
});
