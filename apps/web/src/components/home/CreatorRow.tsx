import useEmblaCarousel from "embla-carousel-react";
import { WheelGesturesPlugin } from "embla-carousel-wheel-gestures";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { useCreatorRowPlaylists } from "@/api/queries";
import { LetsPlayCard } from "@/components/LetsPlayCard";
import { cn } from "@/lib/cn";
import { CREATOR_GRADIENTS } from "@/lib/colors";

interface CreatorRowProps {
  /** Slug du creator — sert à fetch les playlists et linker la card vers
   *  la fiche `/creators/<slug>`. */
  slug: string;
  /** Nom affiché dans le header de la row (titre cliquable). */
  title: string;
  /** Nombre total de let's plays visibles du creator (annoté côté backend
   *  via `?min_playlists=...`). Affiché dans le header + la card creator
   *  plutôt que `playlists.length` (qui est cappé à `limit=15` du sample). */
  playlistsCount?: number | null;
}

/** Seuil minimum de playlists pour qu'un rang creator soit rendu. Sous ce
 *  seuil le carrousel paraît squelettique — on collapse complètement pour
 *  préserver le rythme éditorial de la home. Aligné avec MIN_GAMES_PER_ROW
 *  des rangs tag/genre/franchise. */
const MIN_PLAYLISTS_PER_ROW = 10;

/**
 * Rang creator de la home — card creator + carrousel de let's plays.
 *
 * WHY : intègre les creators directement dans le flux éditorial (au lieu de
 *   la section figée « Creators à la une » d'autrefois). Chaque rang met en
 *   avant un creator + un sample random de ses let's plays — clic sur une
 *   card = 1ʳᵉ vidéo du let's play (pas la fiche jeu), pour réduire les
 *   frictions vers le contenu vidéo. Le compteur affiché est le total réel
 *   des let's plays du creator, pas la taille du sample (qui est cappé par
 *   `limit=15` côté API).
 * STRUCTURE :
 *   - Lazy mount via `whileInView` (place réservée jusqu'au scroll-into-view,
 *     même pattern que FilteredRow → pas de fetch agressif au mount initial)
 *   - Header row-style : eyebrow « Creator », titre cliquable, count, arrow
 *   - Track horizontal avec flèches prev/next (mêmes patterns visuels que
 *     `Carousel` mais sans triple-buffer/loop — set fini ≤ 15)
 *   - Collapse si < `MIN_PLAYLISTS_PER_ROW` playlists (qualité éditoriale)
 * DEPS :
 *   - `useCreatorRowPlaylists(slug)` (cache long, TanStack Query)
 *   - `LetsPlayCard` (composant frère)
 *   - `CREATOR_GRADIENTS` (avatar fallback), Embla (track horizontal)
 */
export function CreatorRow({ slug, title, playlistsCount }: CreatorRowProps) {
  const reduceMotion = useReducedMotion();
  const [mounted, setMounted] = useState(false);

  if (!mounted) {
    return (
      <motion.section
        className="mb-7 min-h-[280px]"
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-50px 0px" }}
        onViewportEnter={() => setMounted(true)}
        transition={{ duration: 0.3, ease: "easeOut" }}
      />
    );
  }

  return <CreatorRowContent slug={slug} title={title} playlistsCount={playlistsCount} />;
}

/** Contenu du rang creator, exporté pour les tests (skip le lazy mount). */
export function CreatorRowContent({ slug, title, playlistsCount }: CreatorRowProps) {
  const { data, isLoading } = useCreatorRowPlaylists(slug);
  const playlists = data ?? [];

  // Collapse : on s'appuie sur `playlistsCount` (compteur réel du creator) si
  // disponible — sinon fallback sur la taille du sample. Les creators sont
  // déjà filtrés côté backend (`?min_playlists=15`), donc en pratique on est
  // au-dessus du seuil ; ce garde-fou couvre le cas où l'API renvoie moins
  // de données que prévu (ex: visibility cascade côté playlists).
  const effectiveCount = playlistsCount ?? playlists.length;
  if (!isLoading && effectiveCount < MIN_PLAYLISTS_PER_ROW) {
    return null;
  }

  const gradient = pickGradient(slug);
  const initials = title.slice(0, 1).toUpperCase();
  const displayCount = playlistsCount ?? playlists.length;

  return (
    <section className="mb-11">
      <header className="mb-4 px-4 sm:px-6 lg:px-8">
        <span className="mb-1.5 inline-block font-semibold font-mono text-[10px] text-accent-to uppercase tracking-[0.14em]">
          Creator
        </span>
        <div className="flex items-baseline gap-3.5">
          <Link
            to={`/creators/${slug}`}
            className="group/rowtitle inline-flex items-baseline gap-2"
          >
            <h2 className="font-display font-semibold text-[22px] text-text -tracking-[0.02em]">
              {title}
            </h2>
            <ArrowUpRight
              size={18}
              strokeWidth={2.25}
              aria-hidden="true"
              className="text-text-dim transition-[transform,color] duration-200 group-hover/rowtitle:translate-x-0.5 group-hover/rowtitle:text-accent-to"
            />
          </Link>
          {displayCount > 0 ? (
            <span className="font-medium font-mono text-[12px] text-text-dim tabular-nums">
              {displayCount}
            </span>
          ) : null}
        </div>
      </header>

      <CreatorRowTrack
        slug={slug}
        title={title}
        gradient={gradient}
        initials={initials}
        displayCount={displayCount}
        playlists={playlists}
      />
    </section>
  );
}

interface CreatorRowTrackProps {
  slug: string;
  title: string;
  gradient: string;
  initials: string;
  displayCount: number;
  playlists: ReturnType<typeof useCreatorRowPlaylists>["data"] extends infer T
    ? Exclude<T, undefined>
    : never;
}

/** Track horizontal (Embla) avec flèches prev/next — mêmes patterns visuels
 *  que `Carousel` (group/carousel, mask gradient, flèches au hover) mais
 *  simplifié : pas de loop (set fini ≤ 15 cards) ni de pré-fetch (données en un
 *  seul payload). Le plugin wheel-gestures conserve le scroll trackpad/molette.
 *  La card creator est rendue à GAUCHE du carrousel, en dehors du track → elle
 *  reste fixe pendant que les let's plays défilent. */
function CreatorRowTrack({
  slug,
  title,
  gradient,
  initials,
  displayCount,
  playlists,
}: CreatorRowTrackProps) {
  const options = useMemo(
    () => ({ dragFree: true, align: "start" as const, slidesToScroll: "auto" as const }),
    [],
  );
  const plugins = useMemo(() => [WheelGesturesPlugin()], []);
  const [emblaRef, emblaApi] = useEmblaCarousel(options, plugins);

  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setCanScrollPrev(emblaApi.canScrollPrev());
    setCanScrollNext(emblaApi.canScrollNext());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect();
    emblaApi.on("select", onSelect).on("reInit", onSelect);
    return () => {
      emblaApi.off("select", onSelect).off("reInit", onSelect);
    };
  }, [emblaApi, onSelect]);

  // Re-init quand le set de let's plays change (Embla ne détecte pas seul les
  // changements d'enfants).
  // biome-ignore lint/correctness/useExhaustiveDependencies: reInit volontaire au changement du nombre de slides
  useEffect(() => {
    emblaApi?.reInit();
  }, [emblaApi, playlists.length]);

  return (
    <div className="flex items-stretch gap-3 px-4 sm:gap-4 sm:px-6 lg:px-8">
      {/* Card creator FIXE à gauche — hors du scroll track, reste visible
       *  pendant que les let's plays défilent. Hauteur alignée sur la card
       *  jeu pour un rendu cohérent. */}
      <Link
        to={`/creators/${slug}`}
        className="group/creator flex w-[140px] shrink-0 flex-col items-center justify-center gap-3 rounded-card border border-white/[0.05] bg-white/[0.025] p-4 text-center transition-[border-color,transform,background-color] duration-200 hover:-translate-y-1 hover:border-white/15 hover:bg-white/[0.04] sm:w-[160px]"
        aria-label={`Voir la fiche du creator ${title}`}
      >
        <span
          aria-hidden="true"
          className={cn(
            "flex size-[64px] items-center justify-center rounded-full",
            "font-display font-semibold text-[26px] text-white",
            "ring-1 ring-white/10 transition-[transform,box-shadow] duration-300 ease-[var(--ease-out)]",
            "group-hover/creator:scale-[1.04] group-hover/creator:shadow-[0_0_0_3px_var(--color-accent-ring)]",
          )}
          style={{ background: gradient }}
        >
          {initials}
        </span>
        <div className="min-w-0">
          <p className="truncate font-medium text-[13px] text-text">{title}</p>
          <p className="mt-0.5 font-mono text-[10px] text-text-dim uppercase tracking-[0.06em]">
            {displayCount} let&apos;s plays
          </p>
        </div>
      </Link>

      {/* Wrapper carousel : flex-1/min-w-0 pour que overflow-x marche dans
       *  un parent flex. `group/carousel` ancre les flèches sur ce sous-bloc
       *  (et pas sur la card creator à gauche). */}
      <div className="group/carousel relative min-w-0 flex-1">
        <div
          ref={emblaRef}
          className="overflow-hidden py-3 [mask-image:linear-gradient(to_right,transparent_0,black_16px,black_calc(100%-16px),transparent_100%)]"
        >
          <div className="flex gap-3 sm:gap-4">
            {playlists.map((p) => {
              if (!p.first_video_youtube_id || !p.game.slug) return null;
              return (
                <div key={p.id} className="min-w-0 shrink-0 grow-0 basis-[140px] sm:basis-[160px]">
                  <LetsPlayCard
                    slug={p.game.slug}
                    name={p.game.name}
                    assets={p.game.assets}
                    year={p.game.first_release_year}
                    category={p.game.category ?? null}
                    playlistId={p.id}
                    firstVideoYoutubeId={p.first_video_youtube_id}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Flèches au hover (desktop md+) — mêmes positions/styles que
         *  Carousel pour homogénéité visuelle entre les rangs jeux et
         *  creators. Ancrées sur le scroll track uniquement (pas sur la
         *  card creator qui est en dehors). */}
        <button
          type="button"
          onClick={() => emblaApi?.scrollPrev()}
          className={cn(
            "absolute top-1/3 left-2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-bg-elevated/90 text-text shadow-lg transition-opacity md:flex",
            canScrollPrev
              ? "opacity-0 focus-visible:opacity-100 group-hover/carousel:opacity-100"
              : "pointer-events-none opacity-0",
          )}
          aria-label="Précédent"
        >
          <ChevronLeft size={22} strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={() => emblaApi?.scrollNext()}
          className={cn(
            "absolute top-1/3 right-2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-bg-elevated/90 text-text shadow-lg transition-opacity md:flex",
            canScrollNext
              ? "opacity-0 focus-visible:opacity-100 group-hover/carousel:opacity-100"
              : "pointer-events-none opacity-0",
          )}
          aria-label="Suivant"
        >
          <ChevronRight size={22} strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}

/** Tirage déterministe d'un gradient à partir du slug. Garde le même
 *  avatar entre les visites pour un creator donné — petit ancrage visuel. */
function pickGradient(slug: string): string {
  const gradients = Object.values(CREATOR_GRADIENTS);
  // Fallback gris défensif inatteignable en pratique (CREATOR_GRADIENTS n'est
  // jamais vide) — garde-fou TS pour `gradients[idx]`. Pas de token dédié : la
  // couleur n'est jamais rendue.
  const fallback = "linear-gradient(135deg, #555, #888)";
  if (gradients.length === 0) return fallback;
  let hash = 0;
  for (let i = 0; i < slug.length; i++) {
    hash = (hash * 31 + slug.charCodeAt(i)) | 0;
  }
  return gradients[Math.abs(hash) % gradients.length] ?? fallback;
}
