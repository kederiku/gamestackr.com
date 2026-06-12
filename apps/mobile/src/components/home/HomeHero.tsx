import { useMemo } from "react";
import { FlatList, Pressable, useWindowDimensions, View } from "react-native";
import { api } from "@/api/queries";
import { useReduceMotionEnabled } from "@/lib/useReduceMotionEnabled";
import { Skeleton } from "../Skeleton";
import { HomeHeroSlide } from "./HomeHeroSlide";
import { type HeroGame, useHomeHeroCarousel } from "./useHomeHeroCarousel";

/** Hauteur du hero — ~58% de l'écran, bornée pour rester immersive sur les
 *  petits devices sans engloutir tout le viewport des grands. Calculée avant
 *  le premier rendu → le skeleton a exactement la même hauteur (anti-CLS). */
function heroHeightFor(windowHeight: number): number {
  return Math.min(Math.max(Math.round(windowHeight * 0.58), 420), 560);
}

/**
 * Hero de la home mobile — carousel des jeux récents, adaptation native de
 * `apps/web/src/components/home/HomeHero.tsx` (format vertical : cover en
 * fond + contenu en bas, pagination par swipe natif + dots).
 *
 * STRUCTURE (orchestrateur) :
 *   - `useHomeHeroCarousel` : state machine (slides, index, auto-advance)
 *   - `HomeHeroSlide` : rendu d'une slide (cover / gradient / texte / CTAs)
 *   - `HeroDots` : pagination tappable
 * DEPS :
 *   - `api.useGamesInfinite({ ordering: "-created_at" })` — même source que
 *     le web (jeux récents).
 *   - `api.useGame(currentSlug)` pour companies / age_ratings / durée /
 *     franchise / description de la slide courante (champs absents du
 *     serializer liste). Cache TanStack → 0 surcoût sur les slides revisitées.
 */
export function HomeHero() {
  const query = api.useGamesInfinite({ ordering: "-created_at" });
  const reduceMotion = useReduceMotionEnabled();
  const { width, height: windowHeight } = useWindowDimensions();
  const heroHeight = heroHeightFor(windowHeight);

  const all = useMemo(() => query.data?.pages.flatMap((p) => p.results) ?? [], [query.data]);
  const { slides, index, listRef, goTo, onScrollBeginDrag, onMomentumScrollEnd } =
    useHomeHeroCarousel(all, reduceMotion, width);

  const currentSlug = slides[index]?.slug;
  const { data: currentDetail } = api.useGame(currentSlug);

  if (query.isLoading) return <HomeHeroSkeleton height={heroHeight} />;
  if (slides.length === 0) return null;

  return (
    <View
      style={{ height: heroHeight }}
      className="relative mb-7"
      accessibilityLabel="Jeux à découvrir"
    >
      <FlatList
        ref={listRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        data={slides}
        keyExtractor={(g) => g.slug}
        renderItem={({ item }) => (
          <HomeHeroSlide
            game={item}
            detail={item.slug === currentSlug ? currentDetail : undefined}
            width={width}
            height={heroHeight}
          />
        )}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        onScrollBeginDrag={onScrollBeginDrag}
        onMomentumScrollEnd={onMomentumScrollEnd}
        initialNumToRender={2}
        maxToRenderPerBatch={2}
        windowSize={3}
      />
      <HeroDots slides={slides} index={index} onSelect={goTo} />
    </View>
  );
}

interface HeroDotsProps {
  slides: HeroGame[];
  index: number;
  onSelect: (i: number) => void;
}

/** Dots de pagination du hero — tappables pour sauter à une slide. Posés sur
 *  la zone basse du gradient (≈ bg du body) → tokens theme-aware lisibles
 *  dans les deux thèmes. */
function HeroDots({ slides, index, onSelect }: HeroDotsProps) {
  if (slides.length <= 1) return null;

  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-0 bottom-4 flex-row items-center justify-center gap-2"
    >
      {slides.map((slide, i) => {
        const isActive = i === index;
        return (
          <Pressable
            key={slide.slug}
            accessibilityRole="button"
            accessibilityLabel={`Jeu ${i + 1} sur ${slides.length} : ${slide.name}`}
            accessibilityState={{ selected: isActive }}
            hitSlop={8}
            onPress={() => onSelect(i)}
          >
            <View
              className={`h-1.5 rounded-full ${isActive ? "w-6 bg-accent-to" : "w-1.5 bg-text-dim/60"}`}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

/** Skeleton du hero pendant le premier fetch — mêmes hauteur et layout que la
 *  slide réelle pour minimiser le CLS à la résolution. */
function HomeHeroSkeleton({ height }: { height: number }) {
  return (
    <View style={{ height }} className="relative mb-7">
      <Skeleton
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
        className="rounded-none"
      />
      <View className="flex-1 justify-end gap-3 px-4 pb-12">
        <Skeleton style={{ height: 12, width: 140, borderRadius: 4 }} />
        <Skeleton style={{ height: 32, width: "70%", borderRadius: 6 }} />
        <Skeleton style={{ height: 12, width: 220, borderRadius: 4 }} />
        <Skeleton style={{ height: 40, borderRadius: 4 }} />
        <View className="flex-row items-center gap-3">
          <Skeleton style={{ flex: 1, height: 48, borderRadius: 12 }} />
          <Skeleton style={{ width: 44, height: 44, borderRadius: 22 }} />
        </View>
      </View>
    </View>
  );
}
