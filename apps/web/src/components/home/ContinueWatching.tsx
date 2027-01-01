import { formatEpisodeLabel } from "@gamestackr/api-client";
import { computeWatchProgress, formatDurationLong } from "@gamestackr/utils";
import { Play } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { CarouselArrows } from "@/components/CarouselArrows";
import { CreatorChip } from "@/components/CreatorChip";
import { RetryNotice } from "@/components/LoadMore";
import { Skeleton } from "@/components/Skeleton";
import { WatchActionsMenu } from "@/components/watch/WatchActionsMenu";
import { useEmblaRow } from "@/lib/useEmblaRow";
import { type ContinueWatchingEntry, useContinueWatchingRow } from "@/watch/useContinueWatching";
import { VideoThumbnail } from "../VideoThumbnail";
import { RowHeading } from "./RowHeading";

/** La reprise utilise le suivi local hors connexion et les sessions du compte connecté. */
export function ContinueWatching() {
  const { items, isLoading, failed, retry, onRemove, onReset, resetting } =
    useContinueWatchingRow();
  const navigate = useNavigate();
  const { emblaRef, ...arrows } = useEmblaRow({
    slideCount: items.length,
  });

  // Skeleton uniquement au tout premier fetch (cache vide) — évite le saut
  // visuel « section absente → section pleine » au login pour les users
  // connectés. Path local : `isLoading` toujours false (localStorage synchrone).
  if (isLoading && items.length === 0) return <ContinueWatchingSkeleton />;
  const notice = failed ? (
    <div className="page-shell">
      <RetryNotice message="Impossible de charger tes vidéos en cours." onRetry={retry} />
    </div>
  ) : null;
  if (items.length === 0) return notice;

  return (
    <section className="mb-9" aria-label="Continue à regarder">
      <RowHeading title="Continue à regarder" count={items.length} />
      {notice}
      {/* group/cwrow : namespace dédié pour le hover des flèches — évite la
       *  collision avec les `group-hover/continue` internes aux cards. */}
      <div className="group/cwrow relative">
        <div
          ref={emblaRef}
          className="overflow-hidden px-4 py-1 [mask-image:linear-gradient(to_right,transparent_0,black_16px,black_calc(100%-16px),transparent_100%)] sm:px-6 lg:px-8"
        >
          <div className="flex gap-4">
            {items.map((entry) => (
              <ContinueCard
                key={entry.youtubeId}
                entry={entry}
                busy={resetting != null && resetting === entry.serverId}
                onRemove={() => onRemove(entry)}
                onResetAndPlay={() =>
                  onReset(entry, () =>
                    navigate(`/playlists/${entry.playlistId}/videos/${entry.youtubeId}`),
                  )
                }
              />
            ))}
          </div>
        </div>

        <CarouselArrows {...arrows} />
      </div>
    </section>
  );
}

interface ContinueCardProps {
  entry: ContinueWatchingEntry;
  busy: boolean;
  onRemove: () => void;
  /** Reset la progress puis navigue vers le lecteur — option « Recommencer
   *  du début » du menu kebab. La navigation est confiée au parent pour
   *  garder la card découplée de `useNavigate`. */
  onResetAndPlay: () => void;
}

/** Card individuelle "Continue à regarder" — thumb 16/9 + body 12px gap. */
function ContinueCard({ entry, busy, onRemove, onResetAndPlay }: ContinueCardProps) {
  const {
    youtubeId,
    playlistId,
    videoThumbnail,
    videoDurationSeconds,
    epNum,
    progressSeconds,
    gameName,
    creatorName,
    creatorAvatarUrl,
  } = entry;

  // Clamp + ratio + restant + % — partagé avec HistoryRow (/profile/history).
  const { remainingSeconds, percent } = computeWatchProgress(progressSeconds, videoDurationSeconds);

  return (
    <div className="group/continue relative w-[min(320px,100%)] shrink-0">
      <Link
        to={`/playlists/${playlistId}/videos/${youtubeId}`}
        className="group/play block rounded-card"
      >
        <div className="relative aspect-video overflow-hidden rounded-card bg-bg-card">
          <VideoThumbnail src={videoThumbnail} />
          {/* Vignette bottom pour lisibilité du time-left + progress bar */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.8),transparent_40%)]"
          />
          {/* EP badge top-left */}
          <span className="absolute top-2 left-2 rounded-[4px] bg-overlay-strong px-1.5 py-0.5 font-mono font-semibold text-xs text-text tracking-[0.06em]">
            {formatEpisodeLabel(epNum)}
          </span>
          {/* Time left bottom-right */}
          <span className="absolute right-2 bottom-3 rounded-[4px] bg-overlay-strong px-1.5 py-0.5 font-medium font-mono text-xs text-text">
            {formatDurationLong(remainingSeconds)} restantes
          </span>
          {/* Play overlay center — hover only, blanc 95% opaque */}
          <span
            aria-hidden="true"
            className="-translate-x-1/2 -translate-y-1/2 pointer-events-none absolute top-1/2 left-1/2 flex size-[52px] motion-safe:scale-[0.9] items-center justify-center rounded-full bg-accent text-on-accent opacity-0 transition-[scale,opacity] duration-(--duration-normal) motion-safe:group-hover/continue:scale-100 group-hover/continue:opacity-100 group-focus-visible/play:opacity-100 motion-safe:group-focus-visible/play:scale-100"
          >
            <Play size={22} strokeWidth={0} fill="currentColor" />
          </span>
          {/* Progress bar bottom — progression de la vidéo */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-white/20"
          >
            <div className="h-full bg-accent" style={{ width: `${percent}%` }} />
          </div>
        </div>
        {/* Body : creator chip + title + meta */}
        <div className="pt-3 pr-1 pl-1">
          <div className="mb-1 inline-flex items-center gap-1.5 text-sm text-text-muted">
            <CreatorChip name={creatorName} avatarUrl={creatorAvatarUrl} />
          </div>
          <p className="mb-1 truncate font-semibold text-sm text-text leading-[1.3]">{gameName}</p>
          <p className="text-sm text-accent">{percent}% · Reprendre</p>
        </div>
      </Link>
      <WatchActionsMenu
        triggerLabel={`Plus d'actions pour ${gameName}`}
        menuLabel={`Actions pour ${gameName}`}
        triggerClassName="grid size-11 place-items-center rounded-full bg-overlay-strong text-text transition-colors hover:bg-bg-chip focus-visible:opacity-100"
        triggerIdleClassName="opacity-100"
        iconStrokeWidth={2.5}
        busy={busy}
        onReset={onResetAndPlay}
        onRemove={onRemove}
        removeLabel="Retirer de la liste"
      />
    </div>
  );
}

/** Placeholder pendant le 1er fetch de `/v1/me/watch-sessions/continue/`
 *  (user connecté, cache vide). Reproduit la silhouette de 4 cards 320px
 *  pour éviter le saut visuel à la résolution. Côté visiteur anonyme,
 *  pas de fetch async → ce composant ne s'affiche jamais. */
function ContinueWatchingSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Chargement des vidéos en cours"
      className="mb-9"
    >
      <div className="mb-4 px-4 sm:px-6 lg:px-8">
        <Skeleton className="mb-1.5 h-3 w-44" />
        <Skeleton className="h-6 w-56" />
      </div>
      <div className="no-scrollbar flex gap-4 overflow-hidden px-4 py-1 sm:px-6 lg:px-8">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="w-[min(320px,100%)] shrink-0">
            <Skeleton className="aspect-video w-full rounded-card" />
            <div className="pt-3">
              <Skeleton className="mb-1.5 h-3 w-24" />
              <Skeleton className="mb-1.5 h-3.5 w-40" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
