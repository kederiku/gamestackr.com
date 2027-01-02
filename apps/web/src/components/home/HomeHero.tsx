import { AnimatePresence, motion } from "framer-motion";
import { useId, useMemo, useRef } from "react";
import { api } from "@/api/queries";
import { GameImage } from "@/components/GameImage";
import { QueryError } from "@/components/QueryError";
import { Skeleton } from "@/components/Skeleton";
import { gameScenes } from "@/lib/gameScene";
import { easeOut, motionDuration } from "@/lib/motion";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { HeroCarouselControls } from "./hero/HeroCarouselControls";
import { HeroContent } from "./hero/HeroContent";
import { MAX_HERO_SLIDES, useHeroCarousel } from "./hero/useHeroCarousel";

/** Le texte participe à la hauteur du panorama, même avec un titre long ou un zoom. */
export function HomeHero({ onRetry }: { onRetry?: () => void }) {
  const panelId = useId();
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const query = api.useGamesInfinite({ ordering: "-created_at" });
  const reduceMotion = useReducedMotion();
  // Le cache peut déjà contenir de nombreuses pages après une navigation.
  const recent = useMemo(() => {
    const games = [];
    for (const page of query.data?.pages ?? []) {
      games.push(...page.results.slice(0, MAX_HERO_SLIDES - games.length));
      if (games.length === MAX_HERO_SLIDES) break;
    }
    return games;
  }, [query.data]);
  const {
    sectionRef,
    slides,
    index,
    setIndex,
    progress,
    isPaused,
    manuallyPaused,
    setHoverPaused,
    setFocusPaused,
    toggleManualPause,
  } = useHeroCarousel(recent, reduceMotion);
  const scenes = useMemo(() => gameScenes(slides), [slides]);

  // Fetch le détail du slide courant pour companies + age_ratings + duration
  // + franchise + description (champs absents du GameList). Cache TanStack →
  // 0 surcoût sur les slides déjà visités.
  const currentSlug = slides[index]?.slug;
  const { data: currentDetail, isLoading: loadingDetail } = api.useGame(currentSlug);
  const primaryFranchise = currentDetail?.franchises?.[0];

  const current = slides[index];
  // Le jeu en vedette fournit le h1. Conserver un repère quand il est absent.
  if (!current) {
    return (
      <>
        <h1 className="sr-only">Accueil</h1>
        {query.isLoading && <HomeHeroSkeleton />}
        {!query.data && (query.isError || query.isPaused) && onRetry && (
          <QueryError title="Impossible de charger les jeux" onRetry={onRetry} />
        )}
      </>
    );
  }

  // Studio principal = 1ère company DEVELOPER, fallback sur la 1ère company.
  const developer =
    currentDetail?.companies?.find((c) => c.role === "DEVELOPER")?.company.name ??
    currentDetail?.companies?.[0]?.company.name;

  // Age rating : 1er rating exposé, ex "PEGI 18" (organization.code + code).
  const firstRating = currentDetail?.age_ratings?.[0]?.age_rating;
  const ageRatingLabel = firstRating
    ? `${firstRating.organization.code} ${firstRating.code}`
    : undefined;

  return (
    <section
      ref={sectionRef}
      aria-label="Jeux à découvrir"
      aria-roledescription={slides.length > 1 ? "carrousel" : undefined}
      className="spotlight flex flex-col"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHoverPaused(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") setHoverPaused(false);
      }}
      // Un clic peut laisser le focus sur « Reprendre » après la sortie du pointeur.
      onFocus={(event) => setFocusPaused(event.target.matches(":focus-visible"))}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocusPaused(false);
      }}
    >
      <HeroCarouselControls
        panelId={panelId}
        slides={slides}
        index={index}
        progress={reduceMotion ? undefined : progress}
        onSelectIndex={setIndex}
        manuallyPaused={manuallyPaused}
        onToggleManualPause={toggleManualPause}
      />
      <div
        id={panelId}
        {...(slides.length > 1
          ? { role: "tabpanel", "aria-labelledby": `${panelId}-tab-${index}` }
          : {})}
        aria-live={isPaused ? "polite" : "off"}
        className="spotlight-panel [touch-action:pan-y_pinch-zoom]"
        onTouchStart={(event) => {
          setHoverPaused(true);
          const touch = event.touches[0];
          const onAction = event.target instanceof Element && event.target.closest("a, button");
          touchStart.current =
            touch && event.touches.length === 1 && !onAction
              ? { x: touch.clientX, y: touch.clientY }
              : null;
        }}
        onTouchCancel={() => {
          setHoverPaused(false);
          touchStart.current = null;
        }}
        onTouchEnd={(event) => {
          if (event.targetTouches.length === 0) setHoverPaused(false);
          const start = touchStart.current;
          touchStart.current = null;
          const end = event.changedTouches[0];
          if (!start || !end || slides.length < 2) return;
          const dx = end.clientX - start.x;
          const dy = end.clientY - start.y;
          if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
          setIndex((index + (dx < 0 ? 1 : -1) + slides.length) % slides.length);
        }}
      >
        <AnimatePresence initial={false}>
          <motion.div
            key={current.id}
            aria-hidden="true"
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : motionDuration.slow, ease: easeOut }}
            className="spotlight-art"
          >
            <GameImage
              slug={current.slug ?? ""}
              name={current.name}
              assets={current.assets}
              preferredType="HERO"
              fallbackTypes={["BANNER", "KEY_ART", "LIBRARY"]}
              aspectRatio="landscape"
              illustrationIndex={scenes[index]}
              className="size-full rounded-none"
              priority
            />
          </motion.div>
        </AnimatePresence>
        <div className="spotlight-body">
          {/* Conserver le bouton de favori et son abonnement à la session pendant la rotation. */}
          <HeroContent
            current={current}
            loadingDetail={loadingDetail}
            description={currentDetail?.description}
            developer={developer}
            totalDurationSeconds={currentDetail?.total_playlists_duration_seconds ?? null}
            ageRatingLabel={ageRatingLabel}
            primaryFranchise={primaryFranchise}
          />
        </div>
      </div>
    </section>
  );
}

function HomeHeroSkeleton() {
  return (
    <div
      className="spotlight"
      role="status"
      aria-label="Chargement des jeux à découvrir"
      aria-busy="true"
    >
      <div className="spotlight-panel">
        <div className="spotlight-body">
          <Skeleton className="h-20 w-4/5" />
          <Skeleton className="mt-4 h-5 w-2/3" />
          <Skeleton className="mt-4 h-[2lh] max-w-lg text-sm leading-relaxed md:text-base" />
          <Skeleton className="mt-5 h-11 w-40" />
        </div>
      </div>
      <div className="h-13 md:hidden" />
    </div>
  );
}
