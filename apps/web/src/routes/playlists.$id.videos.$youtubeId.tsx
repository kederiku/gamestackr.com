import { queryKeys } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { canonicalUrl } from "@gamestackr/constants";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router";
import { catalogNotFound, fetchCatalogDetail, makeLoaderClient } from "@/lib/routeData";
import { pageMeta } from "@/lib/routeMeta";
import { buildBreadcrumbList, buildVideoObjectSchema } from "@/lib/schemas";
import { VideoPlayerScreen } from "@/watch/VideoPlayerScreen";
import type { Route } from "./+types/playlists.$id.videos.$youtubeId";

export { publicCacheHeaders as headers } from "@/lib/routeHeaders";

type Video = components["schemas"]["Video"];
type Playlist = components["schemas"]["Playlist"];

function parsePlaylistId(raw: string | undefined) {
  const id = Number(raw);
  return raw && /^\d+$/.test(raw) && Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

/**
 * Loader — prefetch la playlist par id NUMÉRIQUE puis déshydrate. La queryKey
 * `queryKeys.playlists.detail(playlistId)` (même clé que `usePlaylist`) →
 * hydratation synchrone côté SSR. Loader sur-mesure (et non `prefetchDetail`)
 * car la clé est un nombre, pas un slug.
 */
export async function loader({ params }: Route.LoaderArgs) {
  const playlistId = parsePlaylistId(params.id);
  if (!playlistId) throw catalogNotFound("Playlist introuvable");
  const qc = makeLoaderClient();
  const playlist = await fetchCatalogDetail<Playlist>(
    qc,
    queryKeys.playlists.detail(playlistId),
    "playlists",
    playlistId,
  );
  if (!playlist.videos.some((video) => video.youtube_id === params.youtubeId)) {
    throw catalogNotFound("Vidéo introuvable dans cette playlist");
  }
  return { playlist, dehydratedState: dehydrate(qc) };
}

/**
 * Head SSR : title/description/OG vidéo + JSON-LD VideoObject (rich result
 * vidéo Google). Dépend du `youtubeId` (param) pour cibler la vidéo courante
 * dans la playlist déshydratée.
 */
export function meta({ data, params }: Route.MetaArgs) {
  const playlist = data?.playlist;
  const currentVideo = playlist?.videos.find((v) => v.youtube_id === params.youtubeId);
  if (!playlist || !currentVideo) {
    return pageMeta({
      title: "Vidéo introuvable",
      description: "Cette vidéo n'existe pas ou n'est plus disponible.",
    });
  }
  const canonical = canonicalUrl(`/playlists/${playlist.id}/videos/${currentVideo.youtube_id}`);
  // Fil d'Ariane Accueil > Jeu > Créateur > Épisode N — donne aux moteurs la
  // hiérarchie de la vidéo (imbriquée dans une playlist) + affichage SERP.
  const epNum = playlist.videos.findIndex((v) => v.youtube_id === currentVideo.youtube_id) + 1;
  const breadcrumb = buildBreadcrumbList([
    { name: "Accueil", path: "/" },
    { name: playlist.game.name, path: `/games/${playlist.game.slug ?? ""}` },
    { name: playlist.creator.name, path: `/creators/${playlist.creator.slug ?? ""}` },
    {
      name: `Épisode ${epNum}`,
      path: `/playlists/${playlist.id}/videos/${currentVideo.youtube_id}`,
    },
  ]);
  return pageMeta({
    title: `${currentVideo.title} — ${playlist.game.name}`,
    description: `${playlist.creator.name} · ${playlist.game.name}`,
    canonical,
    ogType: "video.other",
    ogImage: currentVideo.thumbnail_url ?? undefined,
    jsonLd: [buildVideoObjectSchema(currentVideo, playlist, canonical), breadcrumb],
  });
}

export default function VideoPlayerRoute({ loaderData }: Route.ComponentProps) {
  const { id, youtubeId } = useParams<{ id: string; youtubeId: string }>();
  const navigate = useNavigate();

  // La sélection manuelle et la lecture auto remplacent le même élément d'historique.
  function selectVideo(video: Video) {
    navigate(`/playlists/${id}/videos/${video.youtube_id}`, { replace: true });
  }

  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <VideoPlayerScreen
        playlistId={parsePlaylistId(id)}
        youtubeId={youtubeId}
        onSelect={selectVideo}
      />
    </HydrationBoundary>
  );
}
