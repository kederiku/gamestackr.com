import { api } from "@/api/queries";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { LazyHomeRow } from "./LazyHomeRow";
import { PlaylistCarousel } from "./PlaylistCarousel";
import { RowHeading } from "./RowHeading";

interface CreatorRowProps {
  slug: string;
  title: string;
  avatarUrl?: string;
  /** Total du créateur, indépendant des 15 playlists de la sélection. */
  playlistsCount?: number | null;
}

/** Seuil minimum de playlists pour qu'un rang creator soit rendu. Sous ce
 *  seuil le carrousel paraît squelettique — on collapse complètement pour
 *  préserver le rythme éditorial de la home. Aligné avec MIN_GAMES_PER_ROW
 *  des rangs tag/genre/franchise. */
const MIN_PLAYLISTS_PER_ROW = 10;

export function CreatorRow(props: CreatorRowProps) {
  return (
    <LazyHomeRow>
      <CreatorRowContent {...props} />
    </LazyHomeRow>
  );
}

/** Contenu du rang creator, exporté pour les tests (skip le lazy mount). */
export function CreatorRowContent({ slug, title, avatarUrl, playlistsCount }: CreatorRowProps) {
  const { data, isLoading } = api.useCreatorRowPlaylists(slug);
  const playlists = (data ?? []).filter((p) => p.first_video_youtube_id && p.game.slug);

  const displayCount = playlistsCount ?? playlists.length;
  if (!isLoading && (displayCount < MIN_PLAYLISTS_PER_ROW || !playlists.length)) return null;

  return (
    <section className="mb-9">
      <RowHeading
        title={title}
        leading={
          <span className="inline-flex rounded-full ring-1 ring-accent-ring ring-offset-2 ring-offset-bg">
            <CreatorAvatar name={title} avatarUrl={avatarUrl} size={48} />
          </span>
        }
        subtitle={displayCount ? `${displayCount} Let's Plays` : undefined}
        to={`/creators/${slug}`}
        linkLabel="Voir le créateur"
      />
      <div className="page-shell">
        <PlaylistCarousel playlists={playlists} label={`Let's Play de ${title}`} />
      </div>
    </section>
  );
}
