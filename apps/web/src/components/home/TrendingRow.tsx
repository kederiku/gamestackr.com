import { api } from "@/api/queries";
import { CarouselArrows } from "@/components/CarouselArrows";
import { LazyHomeRow } from "@/components/home/LazyHomeRow";
import { LetsPlayCard } from "@/components/LetsPlayCard";
import { useEmblaRow } from "@/lib/useEmblaRow";
import { RowHeading } from "./RowHeading";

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
  return (
    <LazyHomeRow>
      <TrendingRowContent />
    </LazyHomeRow>
  );
}

/** Contenu de la row, exporté pour les tests (skip le lazy mount). */
export function TrendingRowContent() {
  const { data, isLoading } = api.useTrendingPlaylists("week");
  const playlists = (data ?? []).filter((p) => p.first_video_youtube_id && p.game.slug);

  // Collapse si vide / trop maigre. Contrairement aux rows taxonomiques, une
  // row Tendances vide est NORMALE (pas de watch-history récente) — on ne rend
  // simplement rien plutôt qu'un placeholder.
  if (!isLoading && playlists.length < MIN_TRENDING) return null;

  return (
    <section className="mb-9">
      <RowHeading title="Les Let's Play les plus regardés cette semaine" />

      <TrendingRowTrack playlists={playlists} />
    </section>
  );
}

interface TrendingRowTrackProps {
  playlists: NonNullable<ReturnType<typeof api.useTrendingPlaylists>["data"]>;
}

/** Track horizontal (Embla) avec flèches prev/next — mêmes patterns visuels
 *  que `Carousel` / `CreatorRowTrack`, sans loop ni préfetch (set fini servi
 *  en un payload). */
function TrendingRowTrack({ playlists }: TrendingRowTrackProps) {
  const { emblaRef, ...arrows } = useEmblaRow({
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
              <div
                key={p.id}
                className="min-w-0 shrink-0 grow-0 basis-[132px] sm:basis-[164px] xl:basis-[184px]"
              >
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

      <CarouselArrows {...arrows} />
    </div>
  );
}
