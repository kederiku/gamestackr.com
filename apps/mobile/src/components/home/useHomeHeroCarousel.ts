import { hasSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FlatList, NativeScrollEvent, NativeSyntheticEvent } from "react-native";

type Game = components["schemas"]["Game"];

/** Jeu affichable dans le hero — slug garanti (filtre `hasSlug`) : le CTA
 *  « Découvrir » et la clé de slide en dépendent. */
export type HeroGame = Game & { slug: string };

/** Nombre max de slides du hero. Légèrement au-dessus du web (5) : le swipe
 *  natif rend la slide suivante moins coûteuse à atteindre qu'au desktop,
 *  mais au-delà de 6 l'attention se dilue. */
export const MAX_HERO_SLIDES = 6;

/** Délai entre deux slides en auto-advance — aligné sur `SLIDE_INTERVAL_MS`
 *  du hero web (7s : assez long pour lire titre + méta + description). */
export const HERO_AUTO_ADVANCE_MS = 7000;

export interface HomeHeroCarousel {
  /** Slides affichées (filtrées par slug, cappées à MAX_HERO_SLIDES). */
  slides: HeroGame[];
  index: number;
  listRef: RefObject<FlatList<HeroGame> | null>;
  /** Saute à la slide `i` (tap sur un dot). Stoppe l'auto-advance. */
  goTo: (i: number) => void;
  /** À brancher sur la FlatList : 1er swipe = l'utilisateur prend la main. */
  onScrollBeginDrag: () => void;
  /** Sync l'index après un swipe (offset / largeur de slide). */
  onMomentumScrollEnd: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
}

/**
 * State machine du carousel hero mobile — adaptation native de
 * `apps/web/src/components/home/hero/useHeroCarousel.ts` (index, cap des
 * slides, auto-rotation). L'index suit le swipe natif via
 * `onMomentumScrollEnd` (pattern onboarding.tsx, fiable en Jest) plutôt que
 * la viewability.
 *
 * DIVERGENCE ASSUMÉE vs web : pas de pause au hover (pas de souris) ni de
 * bouton pause dédié. À la place, **l'auto-advance s'arrête définitivement à
 * la première interaction** (swipe ou tap sur un dot) : sur tactile,
 * reprendre la rotation après que l'utilisateur a pris la main est perçu
 * comme une perte de contrôle. WCAG 2.2.2 reste couvert : interagir = mettre
 * en pause. Reduce-motion système → aucune auto-rotation du tout.
 *
 * @param all  Jeux récents (seront filtrés par slug + cappés).
 * @param reduceMotion  Désactive l'auto-advance (préférence système).
 * @param slideWidth  Largeur d'une slide en pts (= largeur écran, paging).
 */
export function useHomeHeroCarousel(
  all: Game[],
  reduceMotion: boolean,
  slideWidth: number,
): HomeHeroCarousel {
  const [index, setIndex] = useState(0);
  const [userInteracted, setUserInteracted] = useState(false);
  const listRef = useRef<FlatList<HeroGame>>(null);

  const slides = useMemo(() => all.filter(hasSlug).slice(0, MAX_HERO_SLIDES), [all]);

  // Si les jeux changent et que l'index sort des bornes → reset (parité web).
  useEffect(() => {
    if (slides.length > 0 && index >= slides.length) setIndex(0);
  }, [slides.length, index]);

  // Réf miroir de l'index : l'interval d'auto-advance lit la valeur courante
  // sans figurer dans ses deps — sinon le timer serait recréé à chaque slide
  // et la cadence repartirait de zéro après chaque sync de scroll.
  const indexRef = useRef(index);
  useEffect(() => {
    indexRef.current = index;
  }, [index]);

  // Auto-advance : avance toutes les HERO_AUTO_ADVANCE_MS. Désactivé si
  // reduce-motion / l'utilisateur a pris la main / 0-1 slide.
  useEffect(() => {
    if (reduceMotion || userInteracted || slides.length <= 1) return;
    const id = setInterval(() => {
      const next = (indexRef.current + 1) % slides.length;
      listRef.current?.scrollToIndex({ index: next, animated: true });
      setIndex(next);
    }, HERO_AUTO_ADVANCE_MS);
    return () => clearInterval(id);
  }, [reduceMotion, userInteracted, slides.length]);

  const onScrollBeginDrag = useCallback(() => setUserInteracted(true), []);

  const onMomentumScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (slideWidth <= 0) return;
      const newIndex = Math.round(e.nativeEvent.contentOffset.x / slideWidth);
      setIndex((i) => (newIndex === i ? i : newIndex));
    },
    [slideWidth],
  );

  const goTo = useCallback(
    (i: number) => {
      // État posé AVANT le scroll : l'UI (dots, méta) répond immédiatement,
      // et le scroll n'est qu'un effet de bord (no-op si la liste n'est pas
      // montée — utile aussi en Jest où scrollToIndex peut throw).
      setUserInteracted(true);
      setIndex(i);
      listRef.current?.scrollToIndex({ index: i, animated: !reduceMotion });
    },
    [reduceMotion],
  );

  return { slides, index, listRef, goTo, onScrollBeginDrag, onMomentumScrollEnd };
}
