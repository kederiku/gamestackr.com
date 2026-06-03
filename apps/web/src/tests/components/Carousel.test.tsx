import { getLoopSnapOffset } from "@gamestackr/api-client";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Carousel } from "@/components/Carousel";
import { withQueryClientAndRouter } from "../utils";

interface Game {
  id: number;
  slug: string;
  name: string;
  assets?: never[];
}

function makeGames(n: number): Game[] {
  return Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    slug: `game-${i + 1}`,
    name: `Game ${i + 1}`,
    assets: [],
  }));
}

describe("Carousel", () => {
  it("affiche des skeletons quand isLoading et games vide", () => {
    render(withQueryClientAndRouter(<Carousel games={[]} isLoading />));
    // 6 skeletons (cf. Carousel.tsx → SkeletonCard renderés en boucle [0..5]).
    expect(screen.queryByText(/Game 1/)).not.toBeInTheDocument();
  });

  it("affiche exactement le tableau passé en mode pagination (hasNextPage=true)", () => {
    const games = makeGames(3);
    // biome-ignore lint/suspicious/noExplicitAny: minimal Game shape suffisant pour le rendu
    render(withQueryClientAndRouter(<Carousel games={games as any} hasNextPage />));
    // Chaque GameCard affiche le nom 2× (PlaceholderImage + label sous l'image).
    // Le ratio entre pagination et loop est donc 2× → 6×, pas 1× → 3×.
    expect(screen.getAllByText(/^Game 1$/)).toHaveLength(2);
    expect(screen.getAllByText(/^Game 2$/)).toHaveLength(2);
    expect(screen.getAllByText(/^Game 3$/)).toHaveLength(2);
  });

  it("rend 3× les items en mode seamless loop (loop=true + hasNextPage=false)", () => {
    const games = makeGames(2);
    render(
      withQueryClientAndRouter(
        // biome-ignore lint/suspicious/noExplicitAny: minimal Game shape suffisant
        <Carousel games={games as any} hasNextPage={false} loop />,
      ),
    );
    // Triple-buffer : chaque jeu apparaît 3× × 2 (PlaceholderImage + label).
    expect(screen.getAllByText(/^Game 1$/)).toHaveLength(6);
    expect(screen.getAllByText(/^Game 2$/)).toHaveLength(6);
  });

  it("ne loop pas par défaut sans loop=true (liste statique style franchise)", () => {
    const games = makeGames(3);
    // biome-ignore lint/suspicious/noExplicitAny: minimal Game shape
    render(withQueryClientAndRouter(<Carousel games={games as any} />));
    // Pas de triple-buffer : 1× × 2 (PlaceholderImage + label).
    expect(screen.getAllByText(/^Game 1$/)).toHaveLength(2);
    expect(screen.getAllByText(/^Game 2$/)).toHaveLength(2);
    expect(screen.getAllByText(/^Game 3$/)).toHaveLength(2);
  });

  it("appelle onLoadMore quand on scrolle au-delà de 80% en mode pagination", () => {
    const onLoadMore = vi.fn();
    const games = makeGames(10);
    render(
      withQueryClientAndRouter(
        // biome-ignore lint/suspicious/noExplicitAny: minimal Game shape suffisant
        <Carousel games={games as any} hasNextPage onLoadMore={onLoadMore} />,
      ),
    );

    // Le scrollable est le premier div avec overflow-x-auto. On simule un scroll
    // avec des dimensions qui placent l'utilisateur à 90% (au-delà du seuil 80%).
    const scrollable = document.querySelector(".overflow-x-auto") as HTMLDivElement;
    expect(scrollable).toBeTruthy();
    Object.defineProperty(scrollable, "scrollLeft", {
      configurable: true,
      writable: true,
      value: 850,
    });
    Object.defineProperty(scrollable, "clientWidth", { configurable: true, value: 150 });
    Object.defineProperty(scrollable, "scrollWidth", { configurable: true, value: 1000 });
    fireEvent.scroll(scrollable);

    expect(onLoadMore).toHaveBeenCalled();
  });

  it("n'appelle pas onLoadMore quand isFetchingNextPage=true (debounce concurrent fetch)", () => {
    const onLoadMore = vi.fn();
    const games = makeGames(10);
    render(
      withQueryClientAndRouter(
        <Carousel
          // biome-ignore lint/suspicious/noExplicitAny: minimal Game shape
          games={games as any}
          hasNextPage
          onLoadMore={onLoadMore}
          isFetchingNextPage
        />,
      ),
    );
    const scrollable = document.querySelector(".overflow-x-auto") as HTMLDivElement;
    Object.defineProperty(scrollable, "scrollLeft", {
      configurable: true,
      writable: true,
      value: 850,
    });
    Object.defineProperty(scrollable, "clientWidth", { configurable: true, value: 150 });
    Object.defineProperty(scrollable, "scrollWidth", { configurable: true, value: 1000 });
    fireEvent.scroll(scrollable);
    // Pendant un fetch en cours, scroll au-delà du seuil ne déclenche PAS
    // un nouvel onLoadMore (sinon doublon de fetch concurrent).
    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it("n'appelle pas onLoadMore en mode loop (loop=true + hasNextPage=false)", () => {
    const onLoadMore = vi.fn();
    const games = makeGames(5);
    render(
      withQueryClientAndRouter(
        <Carousel
          // biome-ignore lint/suspicious/noExplicitAny: minimal Game shape
          games={games as any}
          hasNextPage={false}
          loop
          onLoadMore={onLoadMore}
        />,
      ),
    );
    const scrollable = document.querySelector(".overflow-x-auto") as HTMLDivElement;
    Object.defineProperty(scrollable, "scrollLeft", {
      configurable: true,
      writable: true,
      value: 900,
    });
    Object.defineProperty(scrollable, "clientWidth", { configurable: true, value: 150 });
    Object.defineProperty(scrollable, "scrollWidth", { configurable: true, value: 1000 });
    fireEvent.scroll(scrollable);
    expect(onLoadMore).not.toHaveBeenCalled();
  });
});

describe("Carousel — arrow buttons trigger scrollBy", () => {
  const makeArrowGames = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      id: i + 1,
      slug: `game-${i + 1}`,
      name: `Game ${i + 1}`,
      assets: [],
    }));

  it("click flèche 'Suivant' déclenche scrollBy positive", () => {
    render(
      withQueryClientAndRouter(
        <Carousel games={makeArrowGames(10) as never} hasNextPage onLoadMore={vi.fn()} />,
      ),
    );
    const scrollable = document.querySelector(".overflow-x-auto") as HTMLDivElement;
    const scrollBy = vi.fn();
    scrollable.scrollBy = scrollBy as never;

    fireEvent.click(screen.getByRole("button", { name: /^suivant$/i }));
    expect(scrollBy).toHaveBeenCalledWith(expect.objectContaining({ left: expect.any(Number) }));
  });

  it("click flèche 'Précédent' déclenche scrollBy négative", () => {
    render(
      withQueryClientAndRouter(
        <Carousel games={makeArrowGames(10) as never} hasNextPage onLoadMore={vi.fn()} />,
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
    render(withQueryClientAndRouter(<Carousel games={[] as never} isLoading />));
    // 6 SkeletonCard rendus (indices 0..5).
    expect(document.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(5);
  });
});

describe("getLoopSnapOffset (helper triple-buffer)", () => {
  it("retourne null dans la zone safe du 2e bloc", () => {
    expect(getLoopSnapOffset(150, 100)).toBeNull(); // milieu du 2e bloc
  });

  it("snap d'un bloc en arrière quand on dépasse à droite", () => {
    expect(getLoopSnapOffset(220, 100)).toBe(120); // 220 - 100
  });

  it("snap vers le 2e bloc quand on revient au tout début (offset <= 0)", () => {
    expect(getLoopSnapOffset(0, 100)).toBe(100); // cible fixe = blockWidth
    expect(getLoopSnapOffset(-20, 100)).toBe(100);
  });

  it("ne snap PAS dans l'intérieur du 1er bloc (0 < offset < blockWidth)", () => {
    // `offset + blockWidth` dépasserait le scroll max quand un bloc est plus
    // étroit que le viewport → clamp navigateur → boucle bloquée. On laisse donc
    // null ici (le drag lent est géré côté Carousel en désactivant le loop si le
    // contenu tient dans le viewport).
    expect(getLoopSnapOffset(30, 100)).toBeNull();
    expect(getLoopSnapOffset(99, 100)).toBeNull();
  });

  it("retourne null si blockWidth invalide", () => {
    expect(getLoopSnapOffset(50, 0)).toBeNull();
  });
});
