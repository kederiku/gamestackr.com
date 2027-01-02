import { act, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Carousel } from "@/components/Carousel";
import { PlaylistCarousel } from "@/components/home/PlaylistCarousel";
import { buildFakeGame, withQueryClientAndRouter } from "../utils";

afterEach(() => vi.unstubAllGlobals());

// Embla crée un observateur de visibilité des cartes à chaque initialisation.
// On garde son vrai MutationObserver pour couvrir l'ajout des pages React.
function watchCarousel() {
  const starts = vi.fn();
  vi.stubGlobal(
    "IntersectionObserver",
    class extends IntersectionObserver {
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        super(callback, options);
        if (options?.root) starts();
      }
    },
  );
  return starts;
}

it("une seule initialisation au montage puis une seule mesure par page ajoutée", async () => {
  const starts = watchCarousel();
  const games = Array.from({ length: 20 }, (_, id) => buildFakeGame({ id, slug: `jeu-${id}` }));
  const { rerender } = render(withQueryClientAndRouter(<Carousel games={games.slice(0, 10)} />));
  expect.soft(starts).toHaveBeenCalledOnce();
  starts.mockClear();
  await act(async () => rerender(withQueryClientAndRouter(<Carousel games={games} />)));
  expect(starts).toHaveBeenCalledOnce();
});

it("ne démarre pas Embla tant qu’une rangée attend ses playlists", () => {
  const starts = watchCarousel();
  render(<PlaylistCarousel playlists={[]} label="Tendances" />);
  expect(starts).not.toHaveBeenCalled();
});
