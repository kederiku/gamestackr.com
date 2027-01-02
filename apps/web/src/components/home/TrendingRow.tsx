import { api } from "@/api/queries";
import { LazyHomeRow } from "./LazyHomeRow";
import { PlaylistCarousel } from "./PlaylistCarousel";
import { RowHeading } from "./RowHeading";

/** Seuil minimum de playlists pour rendre la row. Sous ce seuil le carrousel
 *  paraît squelettique — on collapse pour préserver le rythme éditorial.
 *  Aligné avec MIN_PLAYLISTS_PER_ROW (CreatorRow) et MIN_GAMES_PER_ROW. */
const MIN_TRENDING = 3;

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

      <div className="page-shell">
        <PlaylistCarousel
          playlists={playlists}
          label="Les Let's Play les plus regardés cette semaine"
        />
      </div>
    </section>
  );
}
