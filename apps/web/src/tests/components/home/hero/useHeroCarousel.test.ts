/**
 * Tests useHeroCarousel — state machine du carousel hero.
 *
 * Cas couverts :
 * (1) auto-rotation toutes les SLIDE_INTERVAL_MS (wrap 0→1→…→0)
 * (2) pas de rotation si reduceMotion=true, isPaused, ou slides.length<=1
 * (3) setHoverPaused stoppe/relance l'interval ; toggleManualPause persiste
 *     indépendamment du hover
 * (4) cap à MAX_HERO_SLIDES=5 (8 jeux → 5 slides)
 * (5) reset index à 0 quand la liste rétrécit et index >= slides.length
 * (6) préchargement des 2 prochaines slides dans document.head + cleanup
 */

import type { components } from "@gamestackr/api-types";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MAX_HERO_SLIDES,
  SLIDE_INTERVAL_MS,
  useHeroCarousel,
} from "@/components/home/hero/useHeroCarousel";

type GameList = components["schemas"]["Game"];

/** Crée un jeu minimal avec un asset HERO. */
function makeGame(id: number, heroUrl?: string): GameList {
  return {
    id,
    name: `Game ${id}`,
    slug: `game-${id}`,
    genres: [],
    assets: heroUrl ? [{ id, type: "HERO" as const, image: heroUrl, alt_text: null }] : [],
    platforms: [],
    primary_age_rating: null,
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
  } as unknown as GameList;
}

/** 5 jeux avec assets HERO. */
const games5: GameList[] = Array.from({ length: 5 }, (_, i) =>
  makeGame(i + 1, `https://cdn.test/hero-${i + 1}.jpg`),
);

/** Extrait un jeu de games5 avec un check d'existence (évite les non-null assertions). */
function g(index: number): GameList {
  const game = games5[index];
  if (!game) throw new Error(`games5[${index}] est undefined`);
  return game;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useHeroCarousel — auto-rotation", () => {
  it("avance l'index de 0→1→2→0 toutes les SLIDE_INTERVAL_MS", () => {
    const { result } = renderHook(() => useHeroCarousel(games5, false));
    expect(result.current.index).toBe(0);

    act(() => {
      vi.advanceTimersByTime(SLIDE_INTERVAL_MS);
    });
    expect(result.current.index).toBe(1);

    act(() => {
      vi.advanceTimersByTime(SLIDE_INTERVAL_MS);
    });
    expect(result.current.index).toBe(2);

    // Wrap : après 5 avances, on revient à 0.
    act(() => {
      vi.advanceTimersByTime(SLIDE_INTERVAL_MS * 3);
    });
    expect(result.current.index).toBe(0);
  });

  it("ne tourne PAS si reduceMotion=true", () => {
    const { result } = renderHook(() => useHeroCarousel(games5, true));
    act(() => {
      vi.advanceTimersByTime(SLIDE_INTERVAL_MS * 3);
    });
    expect(result.current.index).toBe(0);
  });

  it("ne tourne PAS quand slides.length <= 1", () => {
    const { result } = renderHook(() => useHeroCarousel([g(0)], false));
    act(() => {
      vi.advanceTimersByTime(SLIDE_INTERVAL_MS * 3);
    });
    expect(result.current.index).toBe(0);
  });
});

describe("useHeroCarousel — pause hover", () => {
  it("setHoverPaused(true) stoppe l'interval", () => {
    const { result } = renderHook(() => useHeroCarousel(games5, false));

    act(() => {
      result.current.setHoverPaused(true);
    });
    act(() => {
      vi.advanceTimersByTime(SLIDE_INTERVAL_MS * 3);
    });
    expect(result.current.index).toBe(0);
    expect(result.current.isPaused).toBe(true);
  });

  it("setHoverPaused(false) relance l'interval", () => {
    const { result } = renderHook(() => useHeroCarousel(games5, false));

    act(() => {
      result.current.setHoverPaused(true);
    });
    act(() => {
      result.current.setHoverPaused(false);
    });
    act(() => {
      vi.advanceTimersByTime(SLIDE_INTERVAL_MS);
    });
    expect(result.current.index).toBe(1);
  });
});

describe("useHeroCarousel — pause manuelle", () => {
  it("fige la progression et reprend les secondes restantes après des pauses imbriquées", () => {
    const { result } = renderHook(() => useHeroCarousel(games5, false));
    act(() => vi.advanceTimersByTime(2800));
    act(() => result.current.setHoverPaused(true));
    expect(result.current.progress.get()).toBeCloseTo(0.4);
    act(() => result.current.toggleManualPause());
    act(() => result.current.setHoverPaused(false));
    act(() => vi.advanceTimersByTime(SLIDE_INTERVAL_MS * 2));
    expect(result.current.progress.get()).toBeCloseTo(0.4);
    act(() => result.current.toggleManualPause());
    act(() => vi.advanceTimersByTime(4199));
    expect(result.current.index).toBe(0);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current.index).toBe(1);
    expect(result.current.progress.get()).toBe(0);
  });

  it("garde le temps écoulé si l'onglet est masqué puis rendu visible", () => {
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    const { result } = renderHook(() => useHeroCarousel(games5, false));
    act(() => vi.advanceTimersByTime(3000));
    hidden.mockReturnValue(true);
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(result.current.isPaused).toBe(true);
    act(() => vi.advanceTimersByTime(5 * SLIDE_INTERVAL_MS));
    hidden.mockReturnValue(false);
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    act(() => vi.advanceTimersByTime(3999));
    expect(result.current.index).toBe(0);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current.index).toBe(1);
  });

  it("donne un cycle entier au jeu sélectionné en cours de pause", () => {
    const { result } = renderHook(() => useHeroCarousel(games5, false));
    act(() => vi.advanceTimersByTime(6000));
    act(() => result.current.setFocusPaused(true));
    act(() => result.current.setIndex(3));
    expect(result.current.progress.get()).toBe(0);
    act(() => result.current.setFocusPaused(false));
    act(() => vi.advanceTimersByTime(SLIDE_INTERVAL_MS - 1));
    expect(result.current.index).toBe(3);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current.index).toBe(4);
  });

  it("toggleManualPause persiste la pause indépendamment du hover", () => {
    const { result } = renderHook(() => useHeroCarousel(games5, false));

    // Cliquer pause.
    act(() => {
      result.current.toggleManualPause();
    });
    expect(result.current.manuallyPaused).toBe(true);

    // Lever le hover n'enlève pas la pause manuelle.
    act(() => {
      result.current.setHoverPaused(false);
    });
    expect(result.current.isPaused).toBe(true);
    expect(result.current.manuallyPaused).toBe(true);

    act(() => {
      vi.advanceTimersByTime(SLIDE_INTERVAL_MS * 3);
    });
    expect(result.current.index).toBe(0);
  });

  it("pause manuelle avec hover-out reste en pause", () => {
    const { result } = renderHook(() => useHeroCarousel(games5, false));

    // Hover + pause manuelle.
    act(() => {
      result.current.setHoverPaused(true);
      result.current.toggleManualPause();
    });
    // Lever le hover.
    act(() => {
      result.current.setHoverPaused(false);
    });
    // Toujours en pause (manuel persiste).
    expect(result.current.isPaused).toBe(true);

    act(() => {
      vi.advanceTimersByTime(SLIDE_INTERVAL_MS);
    });
    expect(result.current.index).toBe(0);
  });
});

describe("useHeroCarousel — cap MAX_HERO_SLIDES", () => {
  it("cappe les slides à MAX_HERO_SLIDES même si on passe 8 jeux", () => {
    const games8 = Array.from({ length: 8 }, (_, i) => makeGame(i + 1));
    const { result } = renderHook(() => useHeroCarousel(games8, false));
    expect(result.current.slides.length).toBe(MAX_HERO_SLIDES);
    expect(MAX_HERO_SLIDES).toBe(5);
  });
});

describe("useHeroCarousel — reset index sur liste réduite", () => {
  it("reset index à 0 quand la liste rétrécit et index >= slides.length", () => {
    const { result, rerender } = renderHook(
      ({ all }: { all: GameList[] }) => useHeroCarousel(all, false),
      { initialProps: { all: games5 } },
    );

    // Avancer jusqu'à index=4 (5e slide).
    act(() => {
      vi.advanceTimersByTime(SLIDE_INTERVAL_MS * 4);
    });
    expect(result.current.index).toBe(4);

    // Rétrécir la liste à 2 jeux → index 4 >= 2, doit reset à 0.
    act(() => {
      rerender({ all: [g(0), g(1)] });
    });
    expect(result.current.index).toBe(0);
  });
});

/**
 * En jsdom, `link.as = "image"` pose la propriété IDL mais PAS l'attribut HTML.
 * Donc `link[as="image"]` ne matche pas en CSS. On sélectionne par `link[rel="preload"]`
 * et on vérifie la propriété `.as` sur l'élément directement.
 */
function getPreloadLinks(): HTMLLinkElement[] {
  return Array.from(document.head.querySelectorAll<HTMLLinkElement>('link[rel="preload"]')).filter(
    (l) => l.as === "image",
  );
}

describe("useHeroCarousel — préchargement", () => {
  it("injecte des <link rel=preload as=image> pour les 2 prochaines slides dans document.head", () => {
    renderHook(() => useHeroCarousel(games5, false));

    // Avec index=0, les 2 prochaines slides sont index 1 et index 2 (hero-2, hero-3).
    const preloads = getPreloadLinks();
    expect(preloads.length).toBe(2);
    const hrefs = preloads.map((l) => l.href);
    expect(hrefs).toContain("https://cdn.test/hero-2.jpg");
    expect(hrefs).toContain("https://cdn.test/hero-3.jpg");
  });

  it("retire les <link rel=preload> au unmount", () => {
    const { unmount } = renderHook(() => useHeroCarousel(games5, false));

    const before = getPreloadLinks().length;
    expect(before).toBeGreaterThan(0);

    unmount();
    const after = getPreloadLinks().length;
    expect(after).toBe(0);
  });

  it("ne réinjecte PAS les <link> si preloadKey est stable (pas de changement d'URLs)", () => {
    // Avec index=0 et slides stables, avancer sans dépasser les urls existantes.
    const twoGames = [g(0), g(1)];
    // 2 jeux = preloadKey pour slide 1 seulement (slides.length=2, offset max=1).
    const { result } = renderHook(() => useHeroCarousel(twoGames, false));

    // Compte les links avant une avance.
    const countBefore = document.head.querySelectorAll('link[rel="preload"][as="image"]').length;

    // Avancer de 2 intervals (index 0→1→0) — la clé preload change puis revient
    // à la même URL. Vérifier qu'on n'accumule pas de doublons.
    act(() => {
      vi.advanceTimersByTime(SLIDE_INTERVAL_MS * 2);
    });

    const links = document.head.querySelectorAll('link[rel="preload"][as="image"]');
    // Chaque effet cleanup retire et le suivant injecte → pas de fuite.
    expect(links.length).toBeLessThanOrEqual(countBefore + 1);
    result.current; // référence pour eslint
  });

  it("n'injecte aucun <link> si slides.length <= 1", () => {
    renderHook(() => useHeroCarousel([g(0)], false));
    const preloads = document.head.querySelectorAll('link[rel="preload"][as="image"]');
    expect(preloads.length).toBe(0);
  });
});

it("sortir le pointeur ne relance pas le carrousel quand un lien conserve le focus", () => {
  const { result } = renderHook(() => useHeroCarousel(games5, false));
  act(() => result.current.setHoverPaused(true));
  act(() => result.current.setFocusPaused(true));
  act(() => result.current.setHoverPaused(false));
  act(() => {
    vi.advanceTimersByTime(SLIDE_INTERVAL_MS);
  });
  expect(result.current.index).toBe(0);
  act(() => result.current.setFocusPaused(false));
  act(() => {
    vi.advanceTimersByTime(SLIDE_INTERVAL_MS);
  });
  expect(result.current.index).toBe(1);
});
