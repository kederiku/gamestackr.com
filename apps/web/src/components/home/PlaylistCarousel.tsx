import type { PlaylistRow } from "@gamestackr/api-client";
import { CarouselTrack } from "@/components/CarouselTrack";
import { LetsPlayCard } from "@/components/LetsPlayCard";
import { coverIndices } from "@/components/PlaceholderImage";

/** Une sélection finie de séries. La carte mène directement au premier épisode. */
export function PlaylistCarousel({
  playlists,
  label,
}: {
  playlists: PlaylistRow[];
  label: string;
}) {
  if (!playlists.length) return <div aria-hidden className="min-h-[280px] flex-1" />;
  const covers = coverIndices(playlists.map((p) => p.game));
  return (
    <CarouselTrack label={label} inset>
      {playlists.map((p, i) => {
        if (!p.first_video_youtube_id || !p.game.slug) return null;
        return (
          <li
            key={p.id}
            className="min-w-0 shrink-0 grow-0 basis-[132px] sm:basis-[164px] xl:basis-[184px]"
          >
            <LetsPlayCard
              slug={p.game.slug}
              name={p.game.name}
              assets={p.game.assets}
              year={p.game.first_release_year}
              category={p.game.category}
              illustrationIndex={covers[i]}
              playlistId={p.id}
              playlistName={p.name}
              firstVideoYoutubeId={p.first_video_youtube_id}
            />
          </li>
        );
      })}
    </CarouselTrack>
  );
}
