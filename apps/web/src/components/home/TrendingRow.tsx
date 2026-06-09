import { motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, Flame } from "lucide-react";
import { useState } from "react";
import { useTrendingPlaylists } from "@/api/queries";
import { LetsPlayCard } from "@/components/LetsPlayCard";
import { cn } from "@/lib/cn";
import { useEmblaRow } from "@/lib/useEmblaRow";

/** Seuil minimum de playlists pour rendre la row. Sous ce seuil le carrousel
 *  paraît squelettique — on collapse pour préserver le rythme éditorial.
 *  Aligné avec MIN_PLAYLISTS_PER_ROW (CreatorRow) et MIN_GAMES_PER_ROW. */
const MIN_TRENDING = 3;

/**
 * Row « Tendances » de la home — playlists les plus regardées récemment.
 *
 * WHY : premier signal de popularité du produit (le catalogue n'en exposait
 *   aucun). Donne aux visiteurs un point d'entrée « social proof » et alimente
 *   l'engagement. Données = `GET /v1/playlists/trending/` (agrégat watch-history).
 * STRUCTURE :
 *   - Lazy mount via `whileInView` (même pattern que CreatorRow / FilteredRow)
 *   - Header eyebrow « Tendances » + titre (pas de hub `/trending` dédié pour
 *     l'instant → titre non cliquable ; viendra avec la page index playlists)
 *   - Track Embla horizontal de `LetsPlayCard` (clic = 1ʳᵉ vidéo de la playlist)
 *   - Collapse complet si moins de `MIN_TRENDING` playlists (plateforme jeune /
 *     pas encore de watch-history) — la row n'apparaît tout simplement pas.
 * DEPS : `useTrendingPlaylists`, `LetsPlayCard`, `useEmblaRow`.
 */
export function TrendingRow() {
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

  return <TrendingRowContent />;
}

/** Contenu de la row, exporté pour les tests (skip le lazy mount). */
export function TrendingRowContent() {
  const { data, isLoading } = useTrendingPlaylists("week");
  const playlists = (data ?? []).filter((p) => p.first_video_youtube_id && p.game.slug);

  // Collapse si vide / trop maigre. Contrairement aux rows taxonomiques, une
  // row Tendances vide est NORMALE (pas de watch-history récente) — on ne rend
  // simplement rien plutôt qu'un placeholder.
  if (!isLoading && playlists.length < MIN_TRENDING) return null;

  return (
    <section className="mb-11">
      <header className="mb-4 px-4 sm:px-6 lg:px-8">
        <span className="mb-1.5 inline-flex items-center gap-1.5 font-semibold font-mono text-[10px] text-accent-to uppercase tracking-[0.14em]">
          <Flame size={12} strokeWidth={2.5} aria-hidden="true" />
          Tendances
        </span>
        <h2 className="font-display font-semibold text-[22px] text-text -tracking-[0.02em]">
          Les Let&apos;s Play les plus regardés cette semaine
        </h2>
      </header>

      <TrendingRowTrack playlists={playlists} />
    </section>
  );
}

interface TrendingRowTrackProps {
  playlists: NonNullable<ReturnType<typeof useTrendingPlaylists>["data"]>;
}

/** Track horizontal (Embla) avec flèches prev/next — mêmes patterns visuels
 *  que `Carousel` / `CreatorRowTrack`, sans loop ni préfetch (set fini servi
 *  en un payload). */
function TrendingRowTrack({ playlists }: TrendingRowTrackProps) {
  const { emblaRef, canScrollPrev, canScrollNext, scrollPrev, scrollNext } = useEmblaRow({
    slideCount: playlists.length,
  });

  return (
    <div className="group/carousel relative px-4 sm:px-6 lg:px-8">
      <div
        ref={emblaRef}
        className="overflow-hidden py-3 [mask-image:linear-gradient(to_right,transparent_0,black_16px,black_calc(100%-16px),transparent_100%)]"
      >
        <div className="flex gap-3 sm:gap-4">
          {playlists.map((p) => {
            // Garde-fou TS — déjà filtré dans TrendingRowContent.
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

      <button
        type="button"
        onClick={scrollPrev}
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
        onClick={scrollNext}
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
  );
}
