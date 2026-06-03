import type { components } from "@gamestackr/api-types";
import { useEffect, useMemo, useState } from "react";

type GameList = components["schemas"]["Game"];

/** Délai entre 2 slides en mode auto. 7s = aligné sur la durée de
 *  l'animation `hero-progress` (cf. globals.css). Assez long pour lire
 *  le titre + meta + description, assez court pour ne pas s'endormir. */
export const SLIDE_INTERVAL_MS = 7000;
/** Nombre max de jeux affichés dans le carousel hero. Au-delà, l'attention
 *  se dilue et les utilisateurs ratent les dernières slides. */
export const MAX_HERO_SLIDES = 5;

export interface HeroCarousel {
  /** Slides affichées (cappées à MAX_HERO_SLIDES). */
  slides: GameList[];
  index: number;
  setIndex: (i: number) => void;
  isPaused: boolean;
  manuallyPaused: boolean;
  setHoverPaused: (paused: boolean) => void;
  toggleManualPause: () => void;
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
  const [index, setIndex] = useState(0);
  // 2 states distincts pour le pause : `hoverPaused` est temporaire (hover/
  // focus implicite), `manuallyPaused` est explicite (clic bouton pause).
  // Le user qui clique pause veut garder sa pause même après son mouvement
  // de souris — d'où la séparation.
  const [hoverPaused, setHoverPaused] = useState(false);
  const [manuallyPaused, setManuallyPaused] = useState(false);
  const isPaused = hoverPaused || manuallyPaused;

  const slides = useMemo(() => all.slice(0, MAX_HERO_SLIDES), [all]);

  // Si l'index dépasse la longueur (les jeux ont changé), on reset.
  useEffect(() => {
    if (slides.length > 0 && index >= slides.length) {
      setIndex(0);
    }
  }, [slides.length, index]);

  // Auto-rotation : avance l'index toutes les SLIDE_INTERVAL_MS. Désactivée
  // si reduced-motion / paused (hover ou clic) / 0-1 slide.
  useEffect(() => {
    if (reduceMotion || isPaused || slides.length <= 1) return;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % slides.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [reduceMotion, isPaused, slides.length]);

  // Clé stable des URLs des images HERO des 2 prochaines slides. Sérialisée
  // en string pour fournir une dépendance d'effet STABLE : sans ça, l'effet
  // de preload se re-déclenchait à chaque render (objet `slides`/`index`
  // recalculé), retirant puis réinjectant les `<link>` inutilement.
  const preloadKey = useMemo(() => {
    if (slides.length <= 1) return "";
    const hrefs: string[] = [];
    for (let offset = 1; offset <= Math.min(2, slides.length - 1); offset++) {
      const nextSlide = slides[(index + offset) % slides.length];
      const heroAsset = nextSlide?.assets?.find((a) => a.type === "HERO");
      if (heroAsset?.image) hrefs.push(heroAsset.image);
    }
    return hrefs.join("|");
  }, [slides, index]);

  // Preload des 2 prochaines slides : injecte des `<link rel="preload">` dans
  // le `<head>` pour démarrer le téléchargement de leurs images HERO avant la
  // transition. Évite le flash blanc au crossfade sur les connexions lentes.
  // Ne se re-déclenche que quand la liste d'URLs change réellement (`preloadKey`).
  useEffect(() => {
    if (typeof document === "undefined" || preloadKey === "") return;
    const links: HTMLLinkElement[] = [];
    for (const href of preloadKey.split("|")) {
      const link = document.createElement("link");
      link.rel = "preload";
      link.as = "image";
      link.href = href;
      document.head.appendChild(link);
      links.push(link);
    }
    return () => {
      for (const l of links) l.remove();
    };
  }, [preloadKey]);

  return {
    slides,
    index,
    setIndex,
    isPaused,
    manuallyPaused,
    setHoverPaused,
    toggleManualPause: () => setManuallyPaused((p) => !p),
  };
}
