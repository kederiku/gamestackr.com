import { queryKeys, resumeStartSeconds } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { canonicalUrl, LEGAL_PATHS } from "@gamestackr/constants";
import { formatDuration, formatDurationLong } from "@gamestackr/utils";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { ChevronLeft, ListVideo, PackageX, Youtube } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { API_URL } from "@/api/client";
import { api } from "@/api/queries";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { EmptyState } from "@/components/EmptyState";
import { FavoriteButton } from "@/components/FavoriteButton";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { ShareButton } from "@/components/ShareButton";
import { VideoEmbed } from "@/components/VideoEmbed";
import { VideoStackedList } from "@/components/VideoStackedList";
import { ReportTrigger } from "@/feedback/ReportTrigger";
import { cn } from "@/lib/cn";
import { catalogNotFound, fetchCatalogDetail, makeLoaderClient } from "@/lib/routeData";
import { pageMeta } from "@/lib/routeMeta";
import { buildBreadcrumbList, buildVideoObjectSchema } from "@/lib/schemas";
import { useAutoplayNext } from "@/lib/useAutoplayNext";
import { useContinueWatching } from "@/lib/useContinueWatching";
import type { FavoriteEntry } from "@/lib/useFavorites";
import { useWatchedVideos } from "@/lib/useWatchedVideos";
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

/**
 * Page lecteur vidéo — embed YouTube + playlist sidebar (refonte design).
 *
 * WHY : expérience "binge" — lecture séquentielle d'une playlist avec
 *   header créateur/jeu et liste cliquable des autres vidéos. URL deep-
 *   linkable (`/playlists/:id/videos/:youtubeId`). Switch de vidéo utilise
 *   `navigate(..., { replace: true })` — pas de pollution de l'historique.
 * STRUCTURE :
 *   - Head SEO (VideoObject + BreadcrumbList JSON-LD, rich snippet vidéo)
 *     émis côté serveur via le `meta` export de la route
 *   - Bouton retour "Retour à la fiche" (cible la fiche jeu de la playlist)
 *   - Layout 2 cols desktop : main (player + info bloc) + aside sidebar
 *     - Main : VideoEmbed + eyebrow méta + h1 titre + description + actions
 *     - Aside : header card creator/jeu + VideoStackedList (queue)
 *   - Container wide 1680px aligné avec le reste du site
 * DEPS : `api.usePlaylist(id)` (TanStack Query) + `useNavigate`.
 */
function VideoPlayerContent() {
  const { id, youtubeId } = useParams<{ id: string; youtubeId: string }>();
  const navigate = useNavigate();
  const playlistId = parsePlaylistId(id);
  const { data: playlist, isLoading, isError } = api.usePlaylist(playlistId);
  // Auth state — pilote l'activation du beacon de flush final côté
  // VideoEmbed (cf. plus bas). Le hook continue-watching gère déjà la
  // bascule local/remote de son côté.
  const me = api.useMe();

  // Vidéo courante (peut être indéfinie tant que la playlist charge) — sert au
  // tracking de progression ci-dessous. Le head est géré par le `meta` export.
  const currentVideoMeta = playlist?.videos.find((v) => v.youtube_id === youtubeId);

  // Tracking "Continue à regarder" : on N'OUVRE PAS de session au mount —
  // la première propagation de `VideoEmbed.onProgress` arrive uniquement
  // après 15 s de lecture (seuil interne au composant). C'est à ce moment-là
  // qu'on créé la session via `add({...full snapshot, progressSeconds})`.
  // Évite de polluer l'historique avec des visites éclair.
  const { add, updateProgress } = useContinueWatching();
  const hasTrackedRef = useRef(false);
  // Reset du flag au switch de vidéo — chaque nouvelle vidéo doit pouvoir
  // déclencher son propre `add` initial.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `youtubeId` est le trigger volontaire — body ne lit que des refs.
  useEffect(() => {
    hasTrackedRef.current = false;
  }, [youtubeId]);

  const handleProgress = useCallback(
    (currentSeconds: number) => {
      if (!playlist || !currentVideoMeta) return;
      if (!hasTrackedRef.current) {
        // Premier passage du seuil : on crée la session avec le snapshot
        // complet (utile pour le rendu local sans re-fetch).
        const videoIndex =
          playlist.videos.findIndex((v) => v.youtube_id === currentVideoMeta.youtube_id) + 1;
        add({
          videoId: currentVideoMeta.id,
          youtubeId: currentVideoMeta.youtube_id,
          playlistId: playlist.id,
          videoTitle: currentVideoMeta.title,
          videoThumbnail: currentVideoMeta.thumbnail_url ?? "",
          videoDurationSeconds: currentVideoMeta.duration_seconds,
          epNum: videoIndex,
          totalEpisodes: playlist.videos.length,
          gameSlug: playlist.game.slug ?? "",
          gameName: playlist.game.name,
          creatorName: playlist.creator.name,
          creatorSlug: playlist.creator.slug ?? "",
          creatorAvatarUrl: playlist.creator.avatar_url ?? null,
          progressSeconds: currentSeconds,
        });
        hasTrackedRef.current = true;
        return;
      }
      updateProgress(currentVideoMeta.id, currentVideoMeta.youtube_id, currentSeconds);
    },
    [playlist, currentVideoMeta, add, updateProgress],
  );

  // Indicateurs "vu" / "en cours" pour la sidebar — même UX que sur les
  // fiches jeu et créateur (PlaylistAccordion). `progressByYoutubeId` sert
  // aussi à reprendre la lecture à la position sauvée (cf. `startSeconds`
  // passé à VideoEmbed).
  const { completed: watchedIds, progressByYoutubeId } = useWatchedVideos(playlist?.id);

  const handleSwitch = (video: Video) => {
    navigate(`/playlists/${id}/videos/${video.youtube_id}`, { replace: true });
  };

  // Lecture auto : à la fin d'un épisode, enchaîne le suivant si la préférence
  // est active et qu'il existe une vidéo après la courante. `replace` pour ne
  // pas empiler chaque épisode dans l'historique (cohérent avec handleSwitch).
  const { enabled: autoplayNext, toggle: toggleAutoplay } = useAutoplayNext();
  const handleEnded = useCallback(() => {
    if (!autoplayNext || !playlist) return;
    const idx = playlist.videos.findIndex((v) => v.youtube_id === youtubeId);
    const next = idx >= 0 ? playlist.videos[idx + 1] : undefined;
    if (next) {
      navigate(`/playlists/${id}/videos/${next.youtube_id}`, { replace: true });
    }
  }, [autoplayNext, playlist, youtubeId, id, navigate]);

  if (isLoading) {
    return <LoadingSpinner size="lg" fullHeight />;
  }

  if (isError || !playlist) {
    return <EmptyState icon={PackageX} title="Playlist introuvable" fullHeight />;
  }

  const currentVideo = playlist.videos.find((v) => v.youtube_id === youtubeId);
  if (!currentVideo) {
    return <EmptyState icon={PackageX} title="Vidéo introuvable dans cette playlist" fullHeight />;
  }

  // Index 1-based de la vidéo courante dans la playlist — utilisé dans
  // l'eyebrow "Épisode X sur N". Plus parlant que le titre brut (qui peut
  // déjà contenir "EP 04 : ...") et donne l'info de progression dans la série.
  const videoIndex = playlist.videos.findIndex((v) => v.youtube_id === youtubeId) + 1;
  const totalDurationSeconds = playlist.videos.reduce((sum, v) => sum + v.duration_seconds, 0);

  // Snapshot favori (bouton « Ajouter à ma file ») — sauve LA VIDÉO COURANTE
  // (l'épisode regardé), pas la playlist. Forme FavoriteVideo pour rendre la
  // card de la page favoris sans re-fetch (path local anonyme).
  const videoFavorite: FavoriteEntry = {
    type: "video",
    targetId: currentVideo.id,
    addedAt: "",
    serverId: null,
    game: null,
    video: {
      id: currentVideo.id,
      youtube_id: currentVideo.youtube_id,
      // Nom de la vidéo = titre YouTube (subtitle) ; fallback title « Épisode N ».
      name: currentVideo.subtitle || currentVideo.title,
      thumbnail_url: currentVideo.thumbnail_url ?? "",
      playlist_id: playlist.id,
      game_name: playlist.game.name,
      game_slug: playlist.game.slug ?? "",
    },
  };

  // URL YouTube de la vidéo — ouverture externe via le bouton "Voir sur
  // YouTube" pour les users qui préfèrent l'app YT native (mobile / app TV).
  const youtubeUrl = `https://www.youtube.com/watch?v=${currentVideo.youtube_id}`;
  // Reprend la lecture à la position sauvée si on a déjà vu une partie de
  // cette vidéo. 0 = lecture depuis le début. La règle « vidéo terminée →
  // repart de 0 » (anti `YT_ENDED` immédiat) vit dans `resumeStartSeconds`
  // (api-client, partagée avec le mobile).
  const startSeconds = resumeStartSeconds(
    progressByYoutubeId.get(currentVideo.youtube_id) ?? 0,
    watchedIds.has(currentVideo.youtube_id),
  );
  // Beacon de flush final activé UNIQUEMENT pour les users connectés — le
  // path localStorage est synchrone, donc la dernière propagation
  // `onProgress` est déjà persistée. Pour les users connectés, le POST
  // habituel peut être annulé au unload : `sendBeacon` garantit la
  // dernière position. URL absolue car en prod l'API est sur un sous-domaine.
  const isConnected = !!me.data;
  const beaconUrl = isConnected ? `${API_URL}/v1/me/watch-sessions/` : undefined;

  return (
    <div className="mx-auto max-w-[1680px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Bouton "Retour à la fiche" — cible la fiche jeu de la playlist
       *  (vs `navigate(-1)` qui dépend de l'historique navigateur, peu
       *  fiable au refresh / deep-link). Pattern cohérent avec le design. */}
      <Link
        to={`/games/${playlist.game.slug ?? ""}`}
        className="mb-5 inline-flex h-9 items-center gap-1 rounded-pill border border-white/[0.06] bg-white/[0.03] px-3 font-medium text-[13px] text-text-muted transition-[border-color,background-color,color] hover:border-white/10 hover:bg-white/[0.06] hover:text-text"
      >
        <ChevronLeft size={15} strokeWidth={2} aria-hidden="true" />
        <span>Retour à la fiche</span>
      </Link>

      {/* Layout 2 cols desktop : main 1fr + sidebar 360px. Sur mobile,
       *  player en premier puis sidebar en dessous. */}
      <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
        <div className="min-w-0 flex-1">
          <VideoEmbed
            youtubeId={currentVideo.youtube_id}
            onProgress={handleProgress}
            startSeconds={startSeconds}
            beaconUrl={beaconUrl}
            beaconVideoId={currentVideo.id}
            onEnded={handleEnded}
          />

          {/* Transparence RGPD : la lecture charge du contenu hébergé par
           *  YouTube (Google). Mode nocookie côté embed (cf. VideoEmbed). */}
          <p className="mt-2 text-[11px] text-text-faint">
            La vidéo est hébergée par YouTube (Google) et chargée à la lecture.{" "}
            <Link
              to={`${LEGAL_PATHS.privacy}#youtube`}
              className="underline-offset-2 transition-colors hover:text-text-dim hover:underline"
            >
              En savoir plus
            </Link>
            .
          </p>

          {/* Info bloc sous le player — refonte design : eyebrow épisode/
           *  durée/jeu en ligne, titre display, description, actions row. */}
          <div className="mt-5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-medium font-mono text-[11px] uppercase tracking-[0.12em]">
              <span className="text-accent-to">
                Épisode {videoIndex} sur {playlist.videos.length}
              </span>
              <span aria-hidden="true" className="text-text-faint">
                ·
              </span>
              <span className="text-text-dim tabular-nums normal-case tracking-[0.04em]">
                {formatDuration(currentVideo.duration_seconds)}
              </span>
              <span aria-hidden="true" className="text-text-faint">
                ·
              </span>
              <Link
                to={`/games/${playlist.game.slug ?? ""}`}
                className="text-accent-to normal-case tracking-[0.04em] underline-offset-4 transition-opacity hover:opacity-80 hover:underline"
              >
                {playlist.game.name}
              </Link>
            </div>

            <h1 className="mt-3 font-display font-semibold text-[clamp(1.5rem,2.5vw,2rem)] text-text leading-[1.15] -tracking-[0.025em]">
              {currentVideo.title}
            </h1>

            {currentVideo.subtitle ? (
              <p className="mt-3 max-w-prose text-[15px] text-text-muted leading-relaxed">
                {currentVideo.subtitle}
              </p>
            ) : null}

            {/* Actions row : Lecture auto / Sauvegarder / Partager / YouTube /
             *  Signalement. Signalement intégré à la rangée d'actions pour
             *  visibilité immédiate sans scroll (objectif produit). Style
             *  discret conservé (action secondaire) mais positionnement
             *  proéminent. Id NUMÉRIQUE de la Video en base (pas youtube_id). */}
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={toggleAutoplay}
                aria-pressed={autoplayNext}
                aria-label={
                  autoplayNext
                    ? "Lecture auto activée — désactiver l'enchaînement des épisodes"
                    : "Lecture auto désactivée — activer l'enchaînement des épisodes"
                }
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-pill border px-3.5 font-medium text-[13px] transition-[border-color,background-color,color]",
                  autoplayNext
                    ? "border-accent-to/40 bg-accent-to/10 text-text hover:border-accent-to/60"
                    : "border-white/[0.06] bg-white/[0.03] text-text-muted hover:border-white/10 hover:bg-white/[0.06] hover:text-text",
                )}
              >
                <ListVideo size={14} strokeWidth={2} aria-hidden="true" />
                <span>Lecture auto{autoplayNext ? " : activée" : " : désactivée"}</span>
              </button>
              <FavoriteButton entry={videoFavorite} variant="pill" />
              <ShareButton
                url={canonicalUrl(`/playlists/${playlist.id}/videos/${currentVideo.youtube_id}`)}
                title={`${currentVideo.title} — ${playlist.game.name}`}
                text={`${playlist.creator.name} · ${playlist.game.name}`}
              />
              <a
                href={youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-pill border border-white/[0.06] bg-white/[0.03] px-3.5 font-medium text-[13px] text-text-muted transition-[border-color,background-color,color] hover:border-white/10 hover:bg-white/[0.06] hover:text-text"
              >
                <Youtube size={15} strokeWidth={2} aria-hidden="true" />
                <span>Sur YouTube</span>
              </a>
              <ReportTrigger
                target={{ kind: "video", id: currentVideo.id, label: currentVideo.title }}
              />
            </div>
          </div>
        </div>

        {/* Sidebar : header card creator+jeu + VideoStackedList scrollable.
         *  `lg:max-h-[calc(100vh-7rem)]` cape la hauteur sur desktop pour
         *  que la liste de vidéos scroll dans la sidebar plutôt que dans
         *  la page entière (UX YouTube/Netflix). */}
        <aside className="flex shrink-0 flex-col gap-3 lg:max-h-[calc(100vh-7rem)] lg:w-[360px]">
          <Link
            to={`/creators/${playlist.creator.slug ?? ""}`}
            className="group/header flex items-center gap-3 rounded-card border border-white/[0.05] bg-bg-card/70 px-4 py-3.5 transition-[border-color,background-color] hover:border-white/10 hover:bg-bg-card"
          >
            <CreatorAvatar
              name={playlist.creator.name}
              avatarUrl={playlist.creator.avatar_url}
              size={40}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display font-semibold text-[14px] text-text -tracking-[0.01em]">
                {playlist.game.name}
              </p>
              <p className="truncate font-mono text-[11.5px] text-text-dim tracking-[0.02em]">
                par{" "}
                <span className="text-text-muted transition-colors group-hover/header:text-text">
                  {playlist.creator.name}
                </span>{" "}
                · {playlist.videos.length} ép.{" "}
                <span aria-hidden="true" className="text-text-faint">
                  ·
                </span>{" "}
                {formatDurationLong(totalDurationSeconds)}
              </p>
            </div>
            <Youtube
              size={18}
              strokeWidth={2}
              aria-hidden="true"
              className="shrink-0 text-text-dim transition-colors group-hover/header:text-text-muted"
            />
          </Link>

          <div className="min-h-0 flex-1 overflow-y-auto">
            <VideoStackedList
              videos={playlist.videos}
              currentVideoId={currentVideo.youtube_id}
              onSelect={handleSwitch}
              watchedIds={watchedIds}
              progressByYoutubeId={progressByYoutubeId}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function VideoPlayerRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <VideoPlayerContent />
    </HydrationBoundary>
  );
}
