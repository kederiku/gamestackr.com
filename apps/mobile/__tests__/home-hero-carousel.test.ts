/**
 * Tests de la state machine du carousel hero
 * (src/components/home/useHomeHeroCarousel.ts) :
 *  (1) filtre des jeux sans slug + cap à MAX_HERO_SLIDES
 *  (2) auto-advance : avance toutes les HERO_AUTO_ADVANCE_MS, wrap en fin
 *  (3) reduce-motion → aucune auto-rotation
 *  (4) 0-1 slide → aucune auto-rotation
 *  (5) 1er swipe (onScrollBeginDrag) → stoppe l'auto-advance définitivement
 *  (6) goTo (tap dot) → jump + stoppe l'auto-advance
 *  (7) onMomentumScrollEnd → sync de l'index depuis l'offset
 *  (8) reset de l'index quand les slides rétrécissent sous l'index courant
 */

import { act, renderHook } from "@testing-library/react-native";
import {
  HERO_AUTO_ADVANCE_MS,
  MAX_HERO_SLIDES,
  useHomeHeroCarousel,
} from "@/components/home/useHomeHeroCarousel";

// biome-ignore lint/suspicious/noExplicitAny: fixture Game (liste) minimale
const makeGame = (id: number, overrides: Record<string, unknown> = {}): any => ({
  id,
  name: `Jeu ${id}`,
  slug: `jeu-${id}`,
  assets: [],
  ...overrides,
});

const games = (n: number) => Array.from({ length: n }, (_, i) => makeGame(i + 1));

const SLIDE_WIDTH = 375;

// biome-ignore lint/suspicious/noExplicitAny: shape minimale de l'event scroll
const scrollEvent = (offsetX: number): any => ({
  nativeEvent: { contentOffset: { x: offsetX, y: 0 } },
});

describe("useHomeHeroCarousel", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // ── (1) Filtre + cap ──────────────────────────────────────────────────────

  it("filtre les jeux sans slug et cappe à MAX_HERO_SLIDES", () => {
    const all = [...games(7), makeGame(8, { slug: "" }), makeGame(9, { slug: undefined })];
    const { result } = renderHook(() => useHomeHeroCarousel(all, false, SLIDE_WIDTH));

    expect(result.current.slides).toHaveLength(MAX_HERO_SLIDES);
    expect(result.current.slides.every((s) => s.slug.length > 0)).toBe(true);
  });

  // ── (2) Auto-advance ──────────────────────────────────────────────────────

  it("auto-advance : avance toutes les HERO_AUTO_ADVANCE_MS et wrappe", () => {
    const { result } = renderHook(() => useHomeHeroCarousel(games(3), false, SLIDE_WIDTH));
    expect(result.current.index).toBe(0);

    act(() => jest.advanceTimersByTime(HERO_AUTO_ADVANCE_MS));
    expect(result.current.index).toBe(1);

    act(() => jest.advanceTimersByTime(HERO_AUTO_ADVANCE_MS));
    expect(result.current.index).toBe(2);

    // Fin de liste → wrap au début.
    act(() => jest.advanceTimersByTime(HERO_AUTO_ADVANCE_MS));
    expect(result.current.index).toBe(0);
  });

  // ── (3) Reduce-motion ─────────────────────────────────────────────────────

  it("reduce-motion → aucune auto-rotation", () => {
    const { result } = renderHook(() => useHomeHeroCarousel(games(3), true, SLIDE_WIDTH));

    act(() => jest.advanceTimersByTime(HERO_AUTO_ADVANCE_MS * 3));
    expect(result.current.index).toBe(0);
  });

  // ── (4) 0-1 slide ─────────────────────────────────────────────────────────

  it("une seule slide → aucune auto-rotation", () => {
    const { result } = renderHook(() => useHomeHeroCarousel(games(1), false, SLIDE_WIDTH));

    act(() => jest.advanceTimersByTime(HERO_AUTO_ADVANCE_MS * 2));
    expect(result.current.index).toBe(0);
  });

  // ── (5) Swipe utilisateur → stop définitif ────────────────────────────────

  it("onScrollBeginDrag stoppe l'auto-advance définitivement", () => {
    const { result } = renderHook(() => useHomeHeroCarousel(games(3), false, SLIDE_WIDTH));

    act(() => result.current.onScrollBeginDrag());
    act(() => jest.advanceTimersByTime(HERO_AUTO_ADVANCE_MS * 3));
    expect(result.current.index).toBe(0);
  });

  // ── (6) goTo (tap dot) ────────────────────────────────────────────────────

  it("goTo saute à la slide cible et stoppe l'auto-advance", () => {
    const { result } = renderHook(() => useHomeHeroCarousel(games(3), false, SLIDE_WIDTH));

    act(() => result.current.goTo(2));
    expect(result.current.index).toBe(2);

    act(() => jest.advanceTimersByTime(HERO_AUTO_ADVANCE_MS * 2));
    expect(result.current.index).toBe(2);
  });

  // ── (7) Sync après swipe ──────────────────────────────────────────────────

  it("onMomentumScrollEnd synchronise l'index depuis l'offset de scroll", () => {
    const { result } = renderHook(() => useHomeHeroCarousel(games(3), false, SLIDE_WIDTH));

    act(() => result.current.onMomentumScrollEnd(scrollEvent(2 * SLIDE_WIDTH)));
    expect(result.current.index).toBe(2);
  });

  // ── (8) Slides qui rétrécissent ───────────────────────────────────────────

  it("reset l'index à 0 si les slides rétrécissent sous l'index courant", () => {
    const { result, rerender } = renderHook(
      ({ all }: { all: ReturnType<typeof games> }) => useHomeHeroCarousel(all, false, SLIDE_WIDTH),
      { initialProps: { all: games(3) } },
    );

    act(() => result.current.goTo(2));
    expect(result.current.index).toBe(2);

    rerender({ all: games(2) });
    expect(result.current.index).toBe(0);
  });
});
