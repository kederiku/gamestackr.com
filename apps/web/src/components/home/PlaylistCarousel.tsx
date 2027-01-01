import type { PlaylistRow } from "@gamestackr/api-client";
import { CarouselArrows } from "@/components/CarouselArrows";
import { LetsPlayCard } from "@/components/LetsPlayCard";
import { coverIndices } from "@/components/PlaceholderImage";
import { useEmblaRow } from "@/lib/useEmblaRow";

/** Une sélection finie de séries. La carte mène directement au premier épisode. */
export function PlaylistCarousel({ playlists }: { playlists: PlaylistRow[] }) {
  const covers = coverIndices(playlists.map((p) => p.game));
  const { emblaRef, ...arrows } = useEmblaRow({ slideCount: playlists.length });
  return (
    <div className="group/carousel relative min-w-0 flex-1">
      <div
        ref={emblaRef}
        className="overflow-hidden py-3 [mask-image:linear-gradient(to_right,transparent_0,black_16px,black_calc(100%-16px),transparent_100%)]"
      >
        <div className="flex gap-3 sm:gap-4">
          {playlists.map((p, i) => {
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
                  category={p.game.category}
                  illustrationIndex={covers[i]}
                  playlistId={p.id}
                  playlistName={p.name}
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
