import useEmblaCarousel from "embla-carousel-react";
import { WheelGesturesPlugin } from "embla-carousel-wheel-gestures";
import { type KeyboardEvent, useCallback, useEffect, useMemo, useState } from "react";
import { reducedMotionQuery } from "@/lib/motion";

/** Ratio de scroll (0→1) au-delà duquel on pré-fetch la page suivante. */
const LOAD_MORE_THRESHOLD = 0.8;

export interface UseEmblaRowOptions {
  /** Nombre de slides — déclenche un `reInit` quand il change (Embla ne détecte
   *  pas seul les changements d'enfants : nouvelle page, remove, etc.). */
  slideCount: number;
  /** Seamless loop infini (Carousel home). Default false (listes finies). */
  loop?: boolean;
  /** Pré-fetch de la page suivante (mode non-loop uniquement). */
  onLoadMore?: () => void;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
}

interface EmblaRow {
  /** À poser sur le viewport (le conteneur `overflow-hidden`). */
  emblaRef: ReturnType<typeof useEmblaCarousel>[0];
  onKeyDown: (event: KeyboardEvent<HTMLUListElement>) => void;
  canScrollPrev: boolean;
  canScrollNext: boolean;
  scrollPrev: () => void;
  scrollNext: () => void;
}

function pageForSlide(api: NonNullable<ReturnType<typeof useEmblaCarousel>[1]>, index: number) {
  return api.internalEngine().slideRegistry.findIndex((group) => group.includes(index));
}

/**
 * Hook partagé des carrousels horizontaux web (Carousel, CreatorRow,
 * ContinueWatching). Encapsule Embla + le plugin wheel-gestures (scroll
 * trackpad/molette), l'état des flèches, le `reInit` au changement de set, et
 * le pré-fetch de pagination — une seule source pour éviter la duplication.
 *
 * Le rendu (viewport + container + slides + flèches) reste côté composant, qui
 * pose `emblaRef` sur le viewport et câble les flèches sur `scrollPrev/Next`.
 *
 * NB : web uniquement (Embla = DOM). Le mobile garde son implémentation
 * FlatList + `useTripleBuffer`.
 */
export function useEmblaRow({
  slideCount,
  loop = false,
  onLoadMore,
  hasNextPage = false,
  isFetchingNextPage = false,
}: UseEmblaRowOptions): EmblaRow {
  const options = useMemo(
    () => ({
      loop,
      dragFree: true,
      // Embla observe la préférence même si elle change en cours de navigation.
      breakpoints: { [reducedMotionQuery]: { duration: 0 } },
      align: "start" as const,
      // "auto" : les flèches sautent d'une page visible entière.
      slidesToScroll: "auto" as const,
      // En loop, pas de containScroll (le wrap a besoin de tout l'espace) ;
      // sinon "trimSnaps" évite le vide en fin de liste.
      containScroll: (loop ? false : "trimSnaps") as false | "trimSnaps",
    }),
    [loop],
  );
  const plugins = useMemo(() => [WheelGesturesPlugin()], []);
  const [emblaRef, emblaApi] = useEmblaCarousel(options, plugins);

  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setCanScrollPrev(emblaApi.canScrollPrev());
    setCanScrollNext(emblaApi.canScrollNext());

    // slidesInView inclut les bords qui dépassent et les cartes répétées
    // sur la dernière page. Les garder cliquables, mais réserver Tab au
    // groupe choisi, sinon le focus d’Embla ramène à la page précédente.
    const page = emblaApi.internalEngine().slideRegistry[emblaApi.selectedScrollSnap()];
    if (!page?.length) return;
    emblaApi.slideNodes().forEach((slide, index) => {
      const selected = page.includes(index);
      // La sélection précède la mesure de visibilité de la nouvelle page.
      if (selected) slide.removeAttribute("inert");
      for (const control of slide.querySelectorAll<HTMLElement>(
        'a[href], button[aria-haspopup="menu"]',
      )) {
        control.tabIndex = selected && control.getAttribute("aria-expanded") !== "true" ? 0 : -1;
      }
    });
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    const onReInit = () => {
      // Après un changement de largeur, le même numéro de page peut désigner
      // d’autres cartes. Retrouver la cible avant la mesure de visibilité.
      const active = document.activeElement;
      const index = emblaApi.slideNodes().findIndex((slide) => slide.contains(active));
      if (index >= 0) {
        const page = pageForSlide(emblaApi, index);
        if (page >= 0 && page !== emblaApi.selectedScrollSnap()) {
          emblaApi.scrollTo(page, true);
          return; // Le saut déclenche select, qui actualise les commandes.
        }
      }
      onSelect();
    };
    onSelect();
    emblaApi.on("select", onSelect).on("reInit", onReInit);
    return () => {
      emblaApi.off("select", onSelect).off("reInit", onReInit);
    };
  }, [emblaApi, onSelect]);

  // Le viewport masque les cartes, y compris les menus qu'elles contiennent.
  // Ne rien exclure avant la première mesure (SSR et hydratation).
  useEffect(() => {
    if (!emblaApi) return;
    const syncVisibility = () => {
      const visible = new Set(emblaApi.slidesInView());
      if (!visible.size) return;
      emblaApi.slideNodes().forEach((slide, index) => {
        slide.toggleAttribute("inert", !visible.has(index));
      });
    };
    emblaApi.on("slidesInView", syncVisibility);
    syncVisibility();
    return () => {
      emblaApi.off("slidesInView", syncVisibility);
      for (const slide of emblaApi.slideNodes()) slide.removeAttribute("inert");
    };
  }, [emblaApi]);

  function onKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    // Laisser les touches des menus et les raccourcis du navigateur intacts.
    const target = event.target;
    if (
      !emblaApi ||
      !(target instanceof HTMLAnchorElement) ||
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    const slides = emblaApi.slideNodes();
    const current = slides.findIndex((slide) => slide.contains(target));
    if (current < 0) return;
    let index: number;
    switch (event.key) {
      case "ArrowLeft":
        index = current - 1;
        break;
      case "ArrowRight":
        index = current + 1;
        break;
      case "Home":
        index = 0;
        break;
      case "End":
        index = slides.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    const slide = slides[index];
    if (!slide) return;
    // Embla gère Tab nativement. Avec les flèches il faut retrouver sa page
    // (largeur et nombre de cartes variables) avant de déplacer le focus.
    const page = pageForSlide(emblaApi, index);
    if (page < 0) return;
    emblaApi.scrollTo(page, true);
    slide.removeAttribute("inert");
    slide.querySelector("a")?.focus({ preventScroll: true });
  }

  // Re-init au changement du nombre de slides (Embla ne suit pas les enfants).
  // biome-ignore lint/correctness/useExhaustiveDependencies: reInit volontaire au changement du set
  useEffect(() => {
    emblaApi?.reInit();
  }, [emblaApi, slideCount]);

  // Pagination : pré-fetch à 80% du scroll. Désactivé en loop (pas de bout).
  useEffect(() => {
    if (!emblaApi || loop) return;
    const onScroll = () => {
      if (!onLoadMore || !hasNextPage || isFetchingNextPage) return;
      if (emblaApi.scrollProgress() >= LOAD_MORE_THRESHOLD) onLoadMore();
    };
    // Un saut instantané (clavier ou mouvement réduit) peut ne pas émettre scroll.
    emblaApi.on("scroll", onScroll).on("select", onScroll);
    return () => {
      emblaApi.off("scroll", onScroll).off("select", onScroll);
    };
  }, [emblaApi, loop, onLoadMore, hasNextPage, isFetchingNextPage]);

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  return { emblaRef, onKeyDown, canScrollPrev, canScrollNext, scrollPrev, scrollNext };
}
