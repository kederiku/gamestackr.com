import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useId } from "react";
import { api } from "@/api/queries";
import { GameImage } from "@/components/GameImage";
import { Skeleton } from "@/components/Skeleton";
import { gameScenes } from "@/lib/gameScene";
import { HeroCarouselControls } from "./hero/HeroCarouselControls";
import { HeroContent } from "./hero/HeroContent";
import { useHeroCarousel } from "./hero/useHeroCarousel";

/** Le texte participe à la hauteur du panorama, même avec un titre long ou un zoom. */
export function HomeHero() {
  const panelId = useId();
  const query = api.useGamesInfinite({ ordering: "-created_at" });
  const reduceMotion = useReducedMotion();
  const all = query.data?.pages.flatMap((p) => p.results) ?? [];
  const {
    slides,
    index,
    setIndex,
    isPaused,
    manuallyPaused,
    setHoverPaused,
    setFocusPaused,
    toggleManualPause,
  } = useHeroCarousel(all, reduceMotion ?? false);

  // Fetch le détail du slide courant pour companies + age_ratings + duration
  // + franchise + description (champs absents du GameList). Cache TanStack →
  // 0 surcoût sur les slides déjà visités.
  const currentSlug = slides[index]?.slug;
  const { data: currentDetail } = api.useGame(currentSlug);
  const primaryFranchise = currentDetail?.franchises?.[0];

  if (query.isLoading) return <HomeHeroSkeleton />;
  if (slides.length === 0) return null;

  const current = slides[index];
  if (!current) return null;

  // Studio principal = 1ère company DEVELOPER, fallback sur la 1ère company.
  const developer =
    currentDetail?.companies?.find((c) => c.role === "DEVELOPER")?.company.name ??
    currentDetail?.companies?.[0]?.company.name;

  // Même précision à la minute que sur la fiche du jeu.
  const totalDurationSeconds = currentDetail?.total_playlists_duration_seconds ?? null;
  const totalHours =
    totalDurationSeconds && totalDurationSeconds >= 3600
      ? Math.floor(totalDurationSeconds / 3600)
      : null;

  // Age rating : 1er rating exposé, ex "PEGI 18" (organization.code + code).
  const firstRating = currentDetail?.age_ratings?.[0]?.age_rating;
  const ageRatingLabel = firstRating
    ? `${firstRating.organization.code} ${firstRating.code}`
    : undefined;

  return (
    <section
      aria-label="Jeux à découvrir"
      aria-roledescription="carousel"
      className="spotlight"
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onFocus={() => setFocusPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocusPaused(false);
      }}
    >
      <div
        id={panelId}
        {...(slides.length > 1
          ? { role: "tabpanel", "aria-labelledby": `${panelId}-tab-${index}` }
          : {})}
        aria-live={isPaused ? "polite" : "off"}
        className="spotlight-panel"
      >
        <AnimatePresence initial={false}>
          <motion.div
            key={current.id}
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.32 }}
            className="spotlight-art"
          >
            <GameImage
              slug={current.slug ?? ""}
              name={current.name}
              assets={current.assets}
              preferredType="HERO"
              fallbackTypes={["BANNER", "KEY_ART", "LIBRARY"]}
              aspectRatio="landscape"
              illustrationIndex={gameScenes(slides)[index]}
              className="size-full rounded-none"
              priority
            />
          </motion.div>
        </AnimatePresence>
        <div className="spotlight-body">
          <HeroContent
            key={current.id}
            current={current}
            description={currentDetail?.description}
            developer={developer}
            totalHours={totalHours}
            totalMinutes={
              totalDurationSeconds && totalDurationSeconds > 0
                ? totalHours
                  ? Math.floor((totalDurationSeconds % 3600) / 60)
                  : Math.max(1, Math.floor(totalDurationSeconds / 60))
                : undefined
            }
            ageRatingLabel={ageRatingLabel}
            primaryFranchise={primaryFranchise}
          />
        </div>
      </div>
      <HeroCarouselControls
        panelId={panelId}
        slides={slides}
        index={index}
        onSelectIndex={setIndex}
        manuallyPaused={manuallyPaused}
        onToggleManualPause={toggleManualPause}
      />
    </section>
  );
}

function HomeHeroSkeleton() {
  return (
    <div className="spotlight" aria-hidden="true">
      <div className="spotlight-panel">
        <div className="spotlight-body">
          <Skeleton className="h-20 w-4/5" />
          <Skeleton className="mt-4 h-5 w-2/3" />
          <Skeleton className="mt-5 h-11 w-40" />
        </div>
      </div>
    </div>
  );
}
