import { formatEpisodeLabel } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { computeWatchProgress, formatDurationLong } from "@gamestackr/utils";
import { CheckCircle2, Play } from "lucide-react";
import { Link } from "react-router";
import { api } from "@/api/queries";
import { CreatorChip } from "@/components/CreatorChip";
import { VideoThumbnail } from "@/components/VideoThumbnail";
import { WatchActionsMenu } from "@/components/watch/WatchActionsMenu";
import { notify } from "@/lib/toast";

type WatchSession = components["schemas"]["WatchSession"];

interface HistoryRowProps {
  session: WatchSession;
}

/**
 * Card horizontale d'une session — miniature + bloc texte +
 * menu kebab (reset / remove).
 *
 * WHY : extrait de la route `/profile/history` (la plus longue du repo) pour
 *   suivre la convention de découpage (browse/, game-detail/… ont leurs
 *   components/). Porte ses propres mutations — la route ne garde que
 *   l'orchestration (tabs, infinite scroll, clear-all).
 * DEPS : `useResetWatchSession` / `useDeleteWatchSession` (api-client),
 *   `WatchActionsMenu`, `CreatorChip`, `computeWatchProgress`.
 */
export function HistoryRow({ session }: HistoryRowProps) {
  const reset = api.useResetWatchSession();
  const remove = api.useDeleteWatchSession();

  const { progressRatio, remainingSeconds, percent } = computeWatchProgress(
    session.progress_seconds ?? 0,
    session.duration_seconds,
  );

  return (
    <li className="relative">
      <Link
        to={`/playlists/${session.playlist_id}/videos/${session.youtube_id}`}
        className="group/row flex items-center gap-3 rounded-button py-4 pr-12 sm:gap-5 sm:pr-14"
      >
        <div className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-button bg-bg-card sm:w-48">
          <VideoThumbnail src={session.video_thumbnail} />
          {session.completed ? (
            <span className="absolute right-1 bottom-1 grid size-6 place-items-center rounded-full bg-overlay-strong text-status-success">
              <CheckCircle2 size={16} aria-hidden="true" />
            </span>
          ) : (
            <span className="absolute right-1 bottom-1.5 rounded bg-overlay-strong px-1.5 py-0.5 font-medium text-text text-xs tabular-nums">
              {formatDurationLong(remainingSeconds)}
            </span>
          )}
          {!session.completed && progressRatio > 0 ? (
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-overlay">
              <div className="h-full bg-accent" style={{ width: `${percent}%` }} />
            </div>
          ) : null}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-text-muted text-xs sm:text-sm">
            <span className="shrink-0 font-semibold text-accent">
              {formatEpisodeLabel(session.ep_num)}
            </span>
            <span className="truncate">{session.game_name}</span>
          </div>
          <p className="mt-1 line-clamp-2 font-semibold text-sm leading-snug [overflow-wrap:anywhere] transition-colors group-hover/row:text-accent group-focus-visible/row:text-accent sm:text-lg">
            {session.video_title}
          </p>
          <div className="mt-2 flex items-center gap-2 text-text-muted text-xs sm:text-sm">
            <span className="flex min-w-0 items-center gap-1.5 [&>span:last-child]:truncate [&>*:first-child]:shrink-0">
              <CreatorChip name={session.creator_name} avatarUrl={session.creator_avatar_url} />
            </span>
            <span className="shrink-0 text-accent tabular-nums">
              {session.completed ? "Vue" : `${percent}%`}
            </span>
          </div>
        </div>
        <Play
          aria-hidden="true"
          size={20}
          fill="currentColor"
          className="mr-3 hidden text-text-muted transition-colors group-hover/row:text-accent group-focus-visible/row:text-accent sm:block"
        />
      </Link>

      {/* Menu kebab — centré à droite, en dehors du Link pour ne pas être
       *  considéré comme un clic de nav. */}
      <WatchActionsMenu
        triggerLabel={`Actions pour ${session.video_title}`}
        menuLabel={`Actions pour ${session.video_title}`}
        triggerClassName="action-icon bg-transparent text-text-muted hover:text-text"
        placement="center"
        triggerIdleClassName="opacity-100"
        busy={reset.isPending || remove.isPending}
        onReset={() => {
          void reset.mutateAsync(session.id).then(
            () => notify.success("Progression remise à zéro."),
            () => notify.error("Impossible de remettre ta progression à zéro. Réessaie."),
          );
        }}
        onRemove={() => {
          void remove.mutateAsync(session.id).then(
            () => notify.success("Vidéo retirée de ton historique."),
            () => notify.error("Impossible de retirer cette vidéo de ton historique. Réessaie."),
          );
        }}
        removeLabel="Retirer de l'historique"
      />
    </li>
  );
}
