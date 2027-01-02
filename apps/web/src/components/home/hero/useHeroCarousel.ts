import type { components } from "@gamestackr/api-types";
import { animate, type MotionValue, useMotionValue } from "framer-motion";
import {
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { DEFAULT_SIZES, variantSources } from "@/lib/imageVariants";

type GameList = components["schemas"]["Game"];

/** La rotation est suspendue pendant toute interaction avec la sélection. */
export const SLIDE_INTERVAL_MS = 7000;
/** Nombre max de jeux affichés dans le carousel hero. Au-delà, l'attention
 *  se dilue et les utilisateurs ratent les dernières slides. */
export const MAX_HERO_SLIDES = 5;

export interface HeroCarousel {
  sectionRef: RefObject<HTMLElement | null>;
  /** Slides affichées (cappées à MAX_HERO_SLIDES). */
  slides: GameList[];
  index: number;
  setIndex: (i: number) => void;
  progress: MotionValue<number>;
  isPaused: boolean;
  manuallyPaused: boolean;
  setHoverPaused: (paused: boolean) => void;
  setFocusPaused: (paused: boolean) => void;
  toggleManualPause: () => void;
}

function subscribeToVisibility(update: () => void) {
  document.addEventListener("visibilitychange", update);
  return () => document.removeEventListener("visibilitychange", update);
}

function useHeroPreload(game?: GameList) {
  const asset = game?.assets?.find((item) => item.type === "HERO" && item.image);
  const source = asset && variantSources(asset)[0];
  const href = asset?.image;
  const type = source?.type;
  const srcSet = source?.srcSet;

  // Seules les valeurs des attributs comptent si la liste des jeux est recréée.
  useEffect(() => {
    if (!href) return;
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "image";
    link.setAttribute("fetchpriority", "low");
    if (srcSet && type) {
      // Sans href, les navigateurs qui ignorent imagesrcset ne téléchargeront
      // pas l'original en plus de la variante choisie dans <picture>.
      link.type = type;
      link.setAttribute("imagesrcset", srcSet);
      link.setAttribute("imagesizes", DEFAULT_SIZES.landscape);
    } else {
      link.href = href;
    }
    document.head.appendChild(link);
    return () => link.remove();
  }, [href, srcSet, type]);
}

/**
 * State machine du carousel hero — index, pause (hover + manuel), auto-rotation
 * et préchargement des prochaines slides. Extrait de `HomeHero` pour isoler la
 * logique (testable, et garde le composant focalisé sur le rendu).
 *
 * @param all  Liste complète des jeux récents (sera cappée à MAX_HERO_SLIDES).
 * @param reduceMotion  Désactive auto-rotation + barre de progression.
 */
export function useHeroCarousel(all: GameList[], reduceMotion: boolean): HeroCarousel {
  const sectionRef = useRef<HTMLElement>(null);
  const [selection, setIndex] = useState(0);
  const [offscreen, setOffscreen] = useState(false);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [manuallyPaused, setManuallyPaused] = useState(false);
  const [focusPaused, setFocusPaused] = useState(false);
  const hidden = useSyncExternalStore(
    subscribeToVisibility,
    () => document.hidden,
    () => true,
  );
  const slides = useMemo(() => all.slice(0, MAX_HERO_SLIDES), [all]);
  const index = selection < slides.length ? selection : 0;
  const canRotate = !reduceMotion && slides.length > 1;
  const isPaused =
    !canRotate || hidden || offscreen || hoverPaused || focusPaused || manuallyPaused;

  useEffect(() => {
    const section = sectionRef.current;
    if (!canRotate || !section || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      const latest = entries.at(-1);
      if (latest) setOffscreen(!latest.isIntersecting);
    });
    observer.observe(section);
    return () => observer.disconnect();
  }, [canRotate]);

  useEffect(() => {
    if (selection !== index) setIndex(index);
  }, [selection, index]);

  // La barre et le changement de jeu partagent le même délai restant.
  // Motion anime la barre sans rendre à nouveau le panorama à chaque image.
  const progress = useMotionValue(0);
  const gameId = slides[index]?.id;
  const clock = useRef({ gameId, remaining: SLIDE_INTERVAL_MS });
  useLayoutEffect(() => {
    if (gameId !== clock.current.gameId || !canRotate) {
      clock.current = { gameId, remaining: SLIDE_INTERVAL_MS };
    }
    const { remaining } = clock.current;
    progress.set(1 - remaining / SLIDE_INTERVAL_MS);
    if (isPaused) return;

    const deadline = performance.now() + remaining;
    const fill = animate(progress, 1, { duration: remaining / 1000, ease: "linear" });
    function advance() {
      setIndex((i) => (i + 1) % slides.length);
      timer = window.setTimeout(advance, SLIDE_INTERVAL_MS);
    }
    let timer = window.setTimeout(advance, remaining);
    return () => {
      window.clearTimeout(timer);
      fill.stop();
      clock.current.remaining = Math.max(0, deadline - performance.now());
    };
  }, [gameId, isPaused, canRotate, slides.length, progress]);

  const upcoming = (offset: number) =>
    isPaused || slides.length <= offset ? undefined : slides[(index + offset) % slides.length];
  useHeroPreload(upcoming(1));
  useHeroPreload(upcoming(2));

  return {
    sectionRef,
    slides,
    index,
    setIndex,
    progress,
    isPaused,
    manuallyPaused,
    setHoverPaused,
    setFocusPaused,
    toggleManualPause: () => setManuallyPaused((p) => !p),
  };
}
