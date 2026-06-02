import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useGame, useGamesInfinite } from "@/api/queries";
import { GameImage } from "@/components/GameImage";
import { Skeleton } from "@/components/Skeleton";
import { HeroCarouselControls } from "./hero/HeroCarouselControls";
import { HeroContent } from "./hero/HeroContent";
import { useHeroCarousel } from "./hero/useHeroCarousel";

/**
 * Hero featured fullscreen de la home — backdrop full-bleed sous le header
 * sticky transparent, crossfade entre les jeux récents.
 *
 * STRUCTURE (orchestrateur) :
 *   - `useHeroCarousel` : state machine (index, pause, auto-rotation, preload)
 *   - `HeroContent` : bloc texte (eyebrow / titre / méta / description / CTAs)
 *   - `HeroCarouselControls` : dots de pagination + pause (WCAG 2.2.2)
 *   - Les wrappers `AnimatePresence` (crossfade image + texte) restent ici
 *     car la `key` et le mode "wait" pilotent la transition entre slides.
 * DEPS :
 *   - `useGamesInfinite({ ordering: "-created_at" })` (slides)
 *   - `useGame(slug)` pour companies / age_ratings / duration / description du
 *     slide courant (champs absents de GameList). Cache TanStack → 0 surcoût.
 *   - `useReducedMotion` (framer-motion).
 */
export function HomeHero() {
  const query = useGamesInfinite({ ordering: "-created_at" });
  const reduceMotion = useReducedMotion();
  const all = query.data?.pages.flatMap((p) => p.results) ?? [];
  const { slides, index, setIndex, isPaused, manuallyPaused, setHoverPaused, toggleManualPause } =
    useHeroCarousel(all, reduceMotion ?? false);

  // Fetch le détail du slide courant pour companies + age_ratings + duration
  // + franchise + description (champs absents du GameList). Cache TanStack →
  // 0 surcoût sur les slides déjà visités.
  const currentSlug = slides[index]?.slug;
  const { data: currentDetail } = useGame(currentSlug);
  const primaryFranchise = currentDetail?.franchises?.[0];

  if (query.isLoading) return <HomeHeroSkeleton />;
  if (slides.length === 0) return null;

  const current = slides[index];
  if (!current) return null;

  // Studio principal = 1ère company DEVELOPER, fallback sur la 1ère company.
  const developer =
    currentDetail?.companies?.find((c) => c.role === "DEVELOPER")?.company.name ??
    currentDetail?.companies?.[0]?.company.name;

  // Durée totale des walkthroughs en heures (arrondi). Affiché si > 0.
  const totalDurationSeconds = currentDetail?.total_playlists_duration_seconds ?? null;
  const totalHours =
    totalDurationSeconds && totalDurationSeconds > 0
      ? Math.round(totalDurationSeconds / 3600)
      : null;

  // Age rating : 1er rating exposé, ex "PEGI 18" (organization.code + code).
  const firstRating = currentDetail?.age_ratings?.[0]?.age_rating;
  const ageRatingLabel = firstRating
    ? `${firstRating.organization.code} ${firstRating.code}`
    : undefined;

  return (
    <motion.section
      aria-label="Jeux à découvrir"
      aria-roledescription="carousel"
      className="group/hero relative isolate overflow-hidden"
      // -64px = remonte sous le header sticky transparent (h-16).
      style={{ marginTop: "-64px" }}
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onFocus={() => setHoverPaused(true)}
      onBlur={() => setHoverPaused(false)}
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
    >
      <div className="relative h-[clamp(540px,88vh,820px)] w-full">
        {/* Crossfade image : seul le current est dans le DOM. `mode="wait"`
         *  évite l'overlap pendant la transition. */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={current.slug ?? current.id}
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.6, ease: "easeInOut" }}
            className="absolute inset-0"
          >
            <GameImage
              slug={current.slug ?? ""}
              name={current.name}
              assets={current.assets}
              preferredType="HERO"
              fallbackTypes={["BANNER", "LIBRARY"]}
              aspectRatio="landscape"
              className="size-full rounded-none"
              priority={index === 0}
            />
            {/* Multi-gradients overlay (profondeur + lisibilité du texte). */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[linear-gradient(to_top,var(--color-bg)_0%,rgba(10,10,10,0.85)_30%,rgba(10,10,10,0.4)_60%,rgba(10,10,10,0.1)_100%),linear-gradient(to_right,rgba(10,10,10,0.92)_0%,rgba(10,10,10,0.5)_45%,rgba(10,10,10,0.15)_100%),radial-gradient(ellipse_at_30%_60%,rgba(10,10,10,0.4),transparent_70%)]"
            />
          </motion.div>
        </AnimatePresence>

        {/* Glow accent bottom-left — signature visuelle "premium violet". */}
        <div
          aria-hidden="true"
          className="-bottom-32 pointer-events-none absolute left-[5%] z-[1] size-[600px] rounded-full bg-accent-to/25 blur-3xl"
        />

        {/* Bloc texte ancré en bottom-left, par-dessus l'image. */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`text-${current.slug ?? current.id}`}
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
            transition={{ duration: reduceMotion ? 0 : 0.5, ease: "easeOut" }}
            className="absolute inset-x-0 bottom-0 z-10 mx-auto flex max-w-[1680px] flex-col px-4 pb-16 sm:px-6 lg:px-8"
          >
            <HeroContent
              current={current}
              description={currentDetail?.description}
              developer={developer}
              totalHours={totalHours}
              ageRatingLabel={ageRatingLabel}
              primaryFranchise={primaryFranchise}
            />
          </motion.div>
        </AnimatePresence>

        <HeroCarouselControls
          slides={slides}
          index={index}
          onSelectIndex={setIndex}
          isPaused={isPaused}
          manuallyPaused={manuallyPaused}
          onToggleManualPause={toggleManualPause}
          reduceMotion={reduceMotion ?? false}
        />
      </div>
    </motion.section>
  );
}

/** Skeleton du HomeHero pendant le fetch — dimensions exactes pour minimiser
 *  le CLS à la résolution. */
function HomeHeroSkeleton() {
  return (
    <section className="relative overflow-hidden" style={{ marginTop: "-64px" }} aria-hidden="true">
      <Skeleton className="h-[clamp(540px,88vh,820px)] w-full rounded-none" />
      <div className="absolute inset-x-0 bottom-0 z-10 mx-auto flex max-w-[1680px] flex-col px-4 pb-16 sm:px-6 lg:px-8">
        <Skeleton className="mb-4 h-3 w-40" />
        <Skeleton className="mb-5 h-12 w-2/3 sm:h-16 lg:h-20" />
        <Skeleton className="mb-5 h-4 w-72" />
        <Skeleton className="mb-7 h-16 w-[560px] max-w-full" />
        <div className="flex gap-3">
          <Skeleton className="h-[52px] w-44 rounded-button" />
          <Skeleton className="h-[52px] w-52 rounded-button" />
          <Skeleton className="size-11 rounded-button" />
        </div>
      </div>
    </section>
  );
}
