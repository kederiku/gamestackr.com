import { getLoopSnapOffset } from "@gamestackr/api-client";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Carousel } from "@/components/Carousel";
import { withQueryClientAndRouter } from "../utils";

// Embla mesure le DOM réel (offsetWidth/getBoundingClientRect) → inopérant en
// jsdom. On le mocke pour piloter `scrollProgress`/les events et vérifier notre
// CÂBLAGE (load-more au seuil, flèches → scrollPrev/Next), pas Embla lui-même.
const embla = vi.hoisted(() => {
  const handlers = new Map<string, Set<() => void>>();
  const api = {
    progress: 0,
    canPrev: true,
    canNext: true,
    visible: [] as number[],
    selected: 0,
    pages: [
      [0, 1],
      [2, 3],
    ],
    slidesInView: () => api.visible,
    selectedScrollSnap: () => api.selected,
    slideNodes: () => Array.from(document.querySelectorAll("li")),
    internalEngine: () => ({ slideRegistry: api.pages }),
    scrollTo: vi.fn(),
    on: vi.fn((evt: string, cb: () => void) => {
      const set = handlers.get(evt) ?? new Set();
      set.add(cb);
      handlers.set(evt, set);
      return api;
    }),
    off: vi.fn((evt: string, cb: () => void) => {
      handlers.get(evt)?.delete(cb);
      return api;
    }),
    canScrollPrev: vi.fn(() => api.canPrev),
    canScrollNext: vi.fn(() => api.canNext),
    scrollPrev: vi.fn(),
    scrollNext: vi.fn(),
    scrollProgress: vi.fn(() => api.progress),
    reInit: vi.fn(),
    emit(evt: string) {
      for (const cb of handlers.get(evt) ?? []) cb();
    },
    reset() {
      handlers.clear();
      api.progress = 0;
      api.canPrev = true;
      api.canNext = true;
      api.visible = [];
      api.selected = 0;
      api.pages = [
        [0, 1],
        [2, 3],
      ];
      api.scrollTo.mockClear();
      for (const fn of [
        api.on,
        api.off,
        api.scrollPrev,
        api.scrollNext,
        api.reInit,
        api.canScrollPrev,
        api.canScrollNext,
        api.scrollProgress,
      ]) {
        fn.mockClear();
      }
    },
  };
  return { api };
});

vi.mock("embla-carousel-react", () => ({
  default: () => [vi.fn(), embla.api],
}));
vi.mock("embla-carousel-wheel-gestures", () => ({
  WheelGesturesPlugin: () => ({}),
}));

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

// biome-ignore lint/suspicious/noExplicitAny: shape Game minimale suffisante au rendu
function renderCarousel(props: Record<string, any>) {
  return render(withQueryClientAndRouter(<Carousel games={[]} {...props} />));
}

beforeEach(() => embla.api.reset());

describe("Carousel", () => {
  it("affiche des skeletons quand isLoading et games vide", () => {
    renderCarousel({ games: [], isLoading: true });
    expect(screen.queryByText(/Game 1/)).not.toBeInTheDocument();
    // 6 SkeletonCard (aria-hidden) rendus.
    expect(document.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(5);
  });

  it("rend chaque jeu une fois (2× = PlaceholderImage + label) en pagination", () => {
    renderCarousel({ games: makeGames(3), hasNextPage: true });
    expect(screen.getAllByText(/^Game 1$/)).toHaveLength(2);
    expect(screen.getAllByText(/^Game 2$/)).toHaveLength(2);
    expect(screen.getAllByText(/^Game 3$/)).toHaveLength(2);
  });

  it("rend chaque jeu une fois en mode loop (Embla gère le wrap, pas de duplication React)", () => {
    renderCarousel({ games: makeGames(2), hasNextPage: false, loop: true });
    expect(screen.getAllByText(/^Game 1$/)).toHaveLength(2);
    expect(screen.getAllByText(/^Game 2$/)).toHaveLength(2);
  });

  it("filtre les jeux sans slug (pas de lien cassé)", () => {
    const games = [
      { id: 1, slug: "ok", name: "Avec slug", assets: [] },
      { id: 2, name: "Sans slug", assets: [] },
    ];
    renderCarousel({ games });
    expect(screen.getAllByText(/^Avec slug$/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/^Sans slug$/)).not.toBeInTheDocument();
  });

  it("appelle onLoadMore au-delà de 80% de scroll en pagination", () => {
    const onLoadMore = vi.fn();
    renderCarousel({ games: makeGames(10), hasNextPage: true, onLoadMore });
    embla.api.progress = 0.85;
    act(() => embla.api.emit("scroll"));
    expect(onLoadMore).toHaveBeenCalled();
  });

  it("charge aussi la suite après un saut instantané à la dernière page au clavier", () => {
    const onLoadMore = vi.fn();
    renderCarousel({ games: makeGames(4), hasNextPage: true, onLoadMore });
    embla.api.progress = 1;
    act(() => embla.api.emit("select"));
    expect(onLoadMore).toHaveBeenCalledOnce();
  });

  it("une seule demande de page pendant un saut et son inertie avant le rendu du fetch", async () => {
    let resolve: (() => void) | undefined;
    const request = new Promise<void>((done) => {
      resolve = done;
    });
    const onLoadMore = vi.fn(() => request);
    renderCarousel({ games: makeGames(10), hasNextPage: true, onLoadMore });
    embla.api.progress = 0.9;
    act(() => {
      embla.api.emit("select");
      embla.api.emit("scroll");
    });
    await Promise.resolve();
    act(() => embla.api.emit("scroll"));
    expect(onLoadMore).toHaveBeenCalledOnce();
    resolve?.();
    await request;
    act(() => embla.api.emit("scroll"));
    expect(onLoadMore).toHaveBeenCalledTimes(2);
  });

  it("ne surveille pas la progression des rangées sans page suivante", () => {
    renderCarousel({ games: makeGames(4) });
    expect(embla.api.on).not.toHaveBeenCalledWith("scroll", expect.any(Function));
  });

  it("ne recherche les commandes que dans les deux pages concernées lors d’un saut", () => {
    renderCarousel({ games: makeGames(40) });
    const queries = vi.spyOn(HTMLLIElement.prototype, "querySelectorAll");
    try {
      embla.api.selected = 1;
      act(() => embla.api.emit("select"));
      expect(queries.mock.calls.length).toBeLessThanOrEqual(4);
    } finally {
      queries.mockRestore();
    }
    const links = screen.getAllByRole("link");
    expect(links[0]?.tabIndex).toBe(-1);
    expect(links[2]?.tabIndex).toBe(0);
    expect(links[39]?.tabIndex).toBe(-1);
  });

  it("n'appelle pas onLoadMore sous le seuil", () => {
    const onLoadMore = vi.fn();
    renderCarousel({ games: makeGames(10), hasNextPage: true, onLoadMore });
    embla.api.progress = 0.5;
    act(() => embla.api.emit("scroll"));
    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it("n'appelle pas onLoadMore pendant un fetch en cours (anti-doublon)", () => {
    const onLoadMore = vi.fn();
    renderCarousel({
      games: makeGames(10),
      hasNextPage: true,
      onLoadMore,
      isFetchingNextPage: true,
    });
    embla.api.progress = 0.9;
    act(() => embla.api.emit("scroll"));
    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it("ne câble pas le load-more en mode loop", () => {
    const onLoadMore = vi.fn();
    renderCarousel({ games: makeGames(5), hasNextPage: false, loop: true, onLoadMore });
    embla.api.progress = 0.95;
    act(() => embla.api.emit("scroll"));
    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it("flèche Suivant → emblaApi.scrollNext", () => {
    renderCarousel({ games: makeGames(10), hasNextPage: true, onLoadMore: vi.fn() });
    fireEvent.click(screen.getByRole("button", { name: /^suivant$/i }));
    expect(embla.api.scrollNext).toHaveBeenCalled();
  });

  it("flèche Précédent → emblaApi.scrollPrev", () => {
    renderCarousel({ games: makeGames(10), hasNextPage: true, onLoadMore: vi.fn() });
    fireEvent.click(screen.getByRole("button", { name: /^précédent$/i }));
    expect(embla.api.scrollPrev).toHaveBeenCalled();
  });

  it("annonce la rangée contrôlée et ignore les cartes sorties du cadre", () => {
    renderCarousel({ games: makeGames(4), label: "Nouveautés" });
    const list = screen.getByRole("list", { name: "Nouveautés" });
    const next = screen.getByRole("button", { name: /Suivant.*Nouveautés/ });
    expect(next).toHaveAttribute("aria-controls", list.id);
    const slides = screen.getAllByRole("listitem");
    embla.api.visible = [0, 1];
    act(() => embla.api.emit("slidesInView"));
    expect(slides[0]).not.toHaveAttribute("inert");
    expect(slides[2]).toHaveAttribute("inert");
    embla.api.visible = [2, 3];
    act(() => embla.api.emit("slidesInView"));
    expect(slides[0]).toHaveAttribute("inert");
    expect(slides[2]).not.toHaveAttribute("inert");
  });

  it("fait apparaître la carte ciblée avec les flèches, Début et Fin", async () => {
    const user = userEvent.setup();
    renderCarousel({ games: makeGames(4) });
    const links = screen.getAllByRole("link");
    embla.api.visible = [0, 1];
    act(() => embla.api.emit("slidesInView"));
    links[1]?.focus();
    await user.keyboard("{ArrowRight}");
    expect(links[2]).toHaveFocus();
    expect(links[2]?.closest("li")).not.toHaveAttribute("inert");
    expect(embla.api.scrollTo).toHaveBeenCalledWith(1, true);
    await user.keyboard("{End}");
    expect(links[3]).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(links[2]).toHaveFocus();
    await user.keyboard("{Home}");
    expect(links[0]).toHaveFocus();
    await user.keyboard("{Alt>}{ArrowRight}{/Alt}");
    expect(links[0]).toHaveFocus();
  });

  it.each([
    false,
    true,
  ])("après Suivant, Tab ignore les bords des pages adjacentes (boucle %s)", async (loop) => {
    const user = userEvent.setup();
    embla.api.pages = [
      [0, 1],
      [2, 3],
      [4, 5],
    ];
    embla.api.visible = [0, 1, 2];
    renderCarousel({ games: makeGames(6), loop });
    const links = screen.getAllByRole("link");
    const next = screen.getByRole("button", { name: "Suivant" });
    await user.click(next);
    // Embla signale aussi les quelques pixels des deux cartes voisines.
    embla.api.selected = 1;
    embla.api.visible = [1, 2, 3, 4];
    act(() => {
      embla.api.emit("select");
      embla.api.emit("slidesInView");
    });
    expect(links[1]?.tabIndex).toBe(-1);
    expect(links[4]?.tabIndex).toBe(-1);
    await user.tab();
    expect(links[2]).toHaveFocus();
    await user.tab();
    expect(links[3]).toHaveFocus();
    await user.tab();
    expect(document.body).toHaveFocus();
  });

  it.each([
    false,
    true,
  ])("la dernière page incomplète commence au premier nouveau jeu (boucle %s)", async (loop) => {
    const user = userEvent.setup();
    embla.api.pages = [[0, 1], [2, 3], [4]];
    embla.api.selected = 1;
    embla.api.visible = [2, 3];
    renderCarousel({ games: makeGames(5), loop });
    const links = screen.getAllByRole("link");
    await user.click(screen.getByRole("button", { name: "Suivant" }));
    // Une carte répétée reste entièrement visible, à gauche en fin de liste
    // ou à droite quand le début revient dans la boucle.
    embla.api.selected = 2;
    embla.api.canNext = loop;
    embla.api.visible = loop ? [0, 4] : [3, 4];
    act(() => {
      embla.api.emit("select");
      embla.api.emit("slidesInView");
    });
    const repeated = links[loop ? 0 : 3];
    expect(repeated?.closest("li")).not.toHaveAttribute("inert");
    expect(repeated?.tabIndex).toBe(-1);
    await user.tab();
    expect(links[4]).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole("button", { name: loop ? "Suivant" : "Précédent" })).toHaveFocus();
  });

  it("garde le focus sur la commande en butée jusqu'à la tabulation vers les cartes", async () => {
    const user = userEvent.setup();
    renderCarousel({ games: makeGames(4) });
    const next = screen.getByRole("button", { name: "Suivant" });
    await user.click(next);
    embla.api.canNext = false;
    act(() => embla.api.emit("select"));
    expect(next).toHaveFocus();
    expect(next).toHaveAttribute("aria-disabled", "true");
    await user.keyboard("{Enter}");
    expect(embla.api.scrollNext).toHaveBeenCalledTimes(1);
    await user.tab();
    expect(screen.getAllByRole("link")[0]).toHaveFocus();
    expect(next).toBeDisabled();
  });

  it("retrouve la page de la carte focalisée après un changement de largeur", () => {
    embla.api.pages = [
      [0, 1, 2, 3, 4, 5, 6],
      [7, 8],
    ];
    embla.api.visible = [0, 1, 2, 3, 4, 5, 6];
    renderCarousel({ games: makeGames(9) });
    const card = screen.getByRole("link", { name: "Game 7" });
    card.focus();

    // Au redimensionnement, Embla conserve le numéro de page, mais les
    // groupes ont changé. Le saut émet immédiatement un événement select.
    embla.api.pages = [
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
    ];
    embla.api.visible = [0, 1, 2];
    embla.api.scrollTo.mockImplementationOnce((page: number) => {
      embla.api.selected = page;
      embla.api.visible = embla.api.pages[page] ?? [];
      embla.api.emit("select");
    });
    act(() => {
      embla.api.emit("reInit");
      embla.api.emit("slidesInView");
      embla.api.emit("reInit");
    });

    expect(embla.api.scrollTo).toHaveBeenCalledExactlyOnceWith(2, true);
    expect(card).toHaveFocus();
    expect(card.tabIndex).toBe(0);
    expect(card.closest("li")).not.toHaveAttribute("inert");
    expect(screen.getByRole("link", { name: "Game 1" }).closest("li")).toHaveAttribute("inert");
  });

  it("ne revient pas à la carte précédente lors d’une sélection ordinaire", () => {
    renderCarousel({ games: makeGames(4) });
    screen.getByRole("link", { name: "Game 1" }).focus();
    embla.api.selected = 1;
    act(() => embla.api.emit("select"));
    expect(embla.api.scrollTo).not.toHaveBeenCalled();
  });
});

describe("getLoopSnapOffset (helper triple-buffer — toujours utilisé par le mobile)", () => {
  it("retourne null dans la zone safe du 2e bloc", () => {
    expect(getLoopSnapOffset(150, 100)).toBeNull();
  });

  it("snap d'un bloc en arrière quand on dépasse à droite", () => {
    expect(getLoopSnapOffset(220, 100)).toBe(120);
  });

  it("snap vers le 2e bloc quand on revient au tout début (offset <= 0)", () => {
    expect(getLoopSnapOffset(0, 100)).toBe(100);
    expect(getLoopSnapOffset(-20, 100)).toBe(100);
  });

  it("ne snap PAS dans l'intérieur du 1er bloc (0 < offset < blockWidth)", () => {
    expect(getLoopSnapOffset(30, 100)).toBeNull();
    expect(getLoopSnapOffset(99, 100)).toBeNull();
  });

  it("retourne null si blockWidth invalide", () => {
    expect(getLoopSnapOffset(50, 0)).toBeNull();
  });
});

it("retire les commandes inutilisables du parcours clavier", () => {
  embla.api.canPrev = false;
  renderCarousel({ games: makeGames(6) });
  expect(screen.getByRole("button", { name: "Précédent" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Suivant" })).toBeEnabled();
});

it("différencie les couvertures voisines et conserve la première page au chargement de la suite", ({
  onTestFinished,
}) => {
  // Sans observateur, toutes les images restent disponibles avec le lazy loading natif.
  vi.stubGlobal("IntersectionObserver", undefined);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  const games = makeGames(24);
  const { container, unmount } = renderCarousel({ games });
  const covers = (root: HTMLElement) =>
    Array.from(
      root.querySelectorAll<HTMLImageElement>('img[src^="/art/cover-"]'),
      (img) => img.src,
    );
  const first = covers(container);
  expect(first).toHaveLength(24);
  expect(container.querySelector('img[src^="/art/cover-"]')).toHaveAttribute(
    "sizes",
    "(min-width: 1280px) 184px, (min-width: 640px) 164px, 132px",
  );
  expect(new Set(first).size).toBe(24);
  unmount();
  const next = renderCarousel({ games: makeGames(40) });
  const following = covers(next.container);
  expect(following.slice(0, 24)).toEqual(first);
  expect(new Set(following.slice(12, 36)).size).toBe(24);
});
