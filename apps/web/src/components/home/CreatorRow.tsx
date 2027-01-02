import { Link } from "react-router";
import { api } from "@/api/queries";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { LazyHomeRow } from "./LazyHomeRow";
import { PlaylistCarousel } from "./PlaylistCarousel";
import { RowHeading } from "./RowHeading";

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

export function CreatorRow({ slug, title, playlistsCount }: CreatorRowProps) {
  return (
    <LazyHomeRow>
      <CreatorRowContent slug={slug} title={title} playlistsCount={playlistsCount} />
    </LazyHomeRow>
  );
}

/** Contenu du rang creator, exporté pour les tests (skip le lazy mount). */
export function CreatorRowContent({ slug, title, playlistsCount }: CreatorRowProps) {
  const { data, isLoading } = api.useCreatorRowPlaylists(slug);
  const playlists = (data ?? []).filter((p) => p.first_video_youtube_id && p.game.slug);

  const displayCount = playlistsCount ?? playlists.length;
  if (!isLoading && (displayCount < MIN_PLAYLISTS_PER_ROW || !playlists.length)) return null;

  return (
    <section className="mb-9">
      <RowHeading
        title={title}
        to={`/creators/${slug}`}
        count={displayCount}
        linkLabel="Voir le créateur"
      />

      <div className="page-shell flex items-stretch gap-3 sm:gap-4">
        <Link
          to={`/creators/${slug}`}
          className="card-interactive my-3 hidden w-[160px] shrink-0 flex-col items-center justify-center gap-3 p-3 text-center sm:flex"
          aria-label={`Voir la fiche du créateur ${title}`}
        >
          <CreatorAvatar name={title} size={64} />
          <div className="w-full min-w-0">
            <p className="truncate font-semibold text-sm text-text">{title}</p>
            <p className="mt-1 text-text-dim text-xs">{displayCount} Let&apos;s Plays</p>
          </div>
        </Link>
        <PlaylistCarousel playlists={playlists} label={`Let's Play de ${title}`} />
      </div>
    </section>
  );
}
