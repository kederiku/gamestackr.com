import { act, render } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { Carousel } from "@/components/Carousel";
import { withQueryClientAndRouter } from "../utils";

const games = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  slug: `game-${i}`,
  name: `Game ${i}`,
  assets: [],
  genres: [],
  platforms: [],
  primary_age_rating: null,
  created_at: "2025-01-01",
  updated_at: "2025-01-01",
})) satisfies ComponentProps<typeof Carousel>["games"];
afterEach(() => {
  vi.unstubAllGlobals();
});

it("garde les 24 liens et ne monte les jaquettes éloignées qu’à leur approche", () => {
  const watched = new Set<Element>();
  let notify: (target: Element) => void;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(
        fn: (items: Partial<IntersectionObserverEntry>[]) => void,
        options?: IntersectionObserverInit,
      ) {
        if (options?.rootMargin) notify = (target) => fn([{ target, isIntersecting: true }]);
      }
      observe(el: Element) {
        watched.add(el);
      }
      unobserve(el: Element) {
        watched.delete(el);
      }
      disconnect() {
        watched.clear();
      }
    },
  );
  const { container, unmount } = render(withQueryClientAndRouter(<Carousel games={games} />));
  const images = () => container.querySelectorAll('img[src^="/art/cover-"]');
  expect(container.querySelectorAll("li a")).toHaveLength(24);
  expect(images()).toHaveLength(8);
  const offscreen = Array.from(watched).find((el) => el.closest("li")?.textContent === "Game 12");
  if (!offscreen) throw new Error("Jaquette éloignée non observée");
  act(() => notify(offscreen));
  expect(images()).toHaveLength(9);
  expect(watched.has(offscreen)).toBe(false);
  unmount();
  expect(watched.size).toBe(0);
});
