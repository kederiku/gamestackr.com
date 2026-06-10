import { formatEpisodeLabel } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { formatDurationLong } from "@gamestackr/utils";
import { CheckCircle2, Play } from "lucide-react";
import { Link } from "react-router";
import { api } from "@/api/queries";
import { CreatorChip } from "@/components/CreatorChip";
import { WatchActionsMenu } from "@/components/watch/WatchActionsMenu";
import { computeWatchProgress } from "@/lib/watchProgress";

type WatchSession = components["schemas"]["WatchSession"];

interface HistoryRowProps {
  session: WatchSession;
}

/**
 * Card horizontale d'une session — thumbnail YouTube 160px + bloc texte +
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
    <li className="group/row relative rounded-card border border-white/[0.05] bg-bg-card/70 transition-[border-color,background-color] hover:border-white/10 hover:bg-bg-card">
      <Link
        to={`/playlists/${session.playlist_id}/videos/${session.youtube_id}`}
        className="flex items-stretch gap-3 p-3 sm:gap-4 sm:p-4"
      >
        {/* Thumbnail 16/9 fixe à 160px (desktop) / 120px (mobile). */}
        <div className="relative aspect-video w-[120px] shrink-0 overflow-hidden rounded-md ring-1 ring-white/[0.06] sm:w-[160px]">
          <img
            src={session.video_thumbnail}
            alt={session.video_title}
            loading="lazy"
            className="size-full object-cover"
          />
          {session.completed ? (
            <span className="absolute right-1 bottom-1 grid size-5 place-items-center rounded-full bg-emerald-500 text-white">
              <CheckCircle2 size={12} strokeWidth={2.5} aria-hidden="true" />
            </span>
          ) : (
            <span className="absolute right-1 bottom-1 rounded-[4px] bg-black/75 px-1 py-px font-mono font-medium text-[10px] text-white tabular-nums backdrop-blur-md">
              {formatDurationLong(remainingSeconds)}
            </span>
          )}
          {/* Barre de progression pour les sessions en cours (>0 et non terminées). */}
          {!session.completed && progressRatio > 0 ? (
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-white/15"
            >
              <div
                className="h-full bg-gradient-to-r from-accent-from to-accent-to"
                style={{ width: `${percent}%` }}
              />
            </div>
          ) : null}
        </div>

        {/* Bloc texte */}
        <div className="min-w-0 flex-1">
          <div className="mb-1 inline-flex items-center gap-1.5 font-mono text-[10px] text-text-dim uppercase tracking-[0.1em]">
            <span className="text-accent-to">{formatEpisodeLabel(session.ep_num)}</span>
            <span aria-hidden="true" className="text-text-faint">
              ·
            </span>
            <span>{session.game_name}</span>
          </div>
          <p className="line-clamp-2 font-display font-semibold text-[14px] text-text -tracking-[0.005em] sm:text-[15px]">
            {session.video_title}
          </p>
          <div className="mt-2 inline-flex items-center gap-1.5 font-mono text-[11px] text-text-dim">
            <CreatorChip
              name={session.creator_name}
              slug={session.creator_slug}
              avatarUrl={session.creator_avatar_url}
            />
            <span aria-hidden="true" className="text-text-faint">
              ·
            </span>
            <span className="text-accent-to">{session.completed ? "Vue" : `${percent}%`}</span>
          </div>
        </div>

        {/* Icône play hover */}
        <div
          aria-hidden="true"
          className="hidden shrink-0 items-center pr-2 opacity-0 transition-opacity group-hover/row:opacity-100 sm:flex"
        >
          <Play size={20} fill="currentColor" strokeWidth={0} className="text-accent-to" />
        </div>
      </Link>

      {/* Menu kebab — absolute top-right, en dehors du Link pour ne pas être
       *  considéré comme un clic de nav. */}
      <WatchActionsMenu
        triggerLabel={`Actions pour ${session.video_title}`}
        menuLabel={`Actions pour ${session.video_title}`}
        triggerClassName="grid size-7 place-items-center rounded-full bg-bg-elevated/80 text-text-muted backdrop-blur-md transition-[opacity,color,background-color] hover:bg-bg-elevated hover:text-text focus-visible:opacity-100"
        triggerIdleClassName="opacity-0 group-hover/row:opacity-100"
        onReset={() => reset.mutate(session.id)}
        onRemove={() => remove.mutate(session.id)}
        removeLabel="Retirer de l'historique"
      />
    </li>
  );
}
