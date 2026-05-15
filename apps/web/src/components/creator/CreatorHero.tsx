import type { components } from "@gamestackr/api-types";
import { ExternalLink } from "lucide-react";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { formatDurationLong } from "@/lib/duration";

type Creator = components["schemas"]["Creator"];

interface CreatorHeroProps {
  creator: Creator;
}

/** Hero "profile" du créateur : avatar à gauche, infos à droite (mobile :
 * empilé centré). Pattern Letterboxd "Director" — sobre, métadonnées
 * lisibles, CTA YouTube discret.
 *
 * Les 4 stats viennent du `CreatorSerializer` annoté (cf. backend
 * `CreatorViewSet.get_queryset`). Quand `null` (cas du nested dans
 * PlaylistSerializer ou aucune playlist visible), on n'affiche pas la
 * meta line — pas de fallback inventé. */
export function CreatorHero({ creator }: CreatorHeroProps) {
  const hasStats =
    creator.playlists_count != null &&
    creator.videos_count != null &&
    creator.total_duration_seconds != null &&
    creator.unique_games_count != null;

  return (
    <header className="flex flex-col items-center gap-6 text-center sm:flex-row sm:items-start sm:gap-6 sm:text-left">
      <CreatorAvatar
        name={creator.name}
        avatarUrl={creator.avatar_url}
        size={120}
      />
      <div className="min-w-0 flex-1">
        <p className="mb-1 font-medium text-text-dim text-xs uppercase tracking-wider">
          Creator
        </p>
        <h1 className="font-bold text-text text-3xl leading-tight -tracking-tight sm:text-4xl">
          {creator.name}
        </h1>
        {hasStats ? (
          <CreatorMetaLine
            playlistsCount={creator.playlists_count as number}
            videosCount={creator.videos_count as number}
            totalDurationSeconds={creator.total_duration_seconds as number}
            uniqueGamesCount={creator.unique_games_count as number}
          />
        ) : null}
        {creator.channel_url ? (
          <a
            href={creator.channel_url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex h-10 items-center gap-2 rounded-button border border-bg-divider/60 bg-bg-elevated/60 px-4 font-medium text-sm text-text transition-colors hover:border-text-dim hover:bg-bg-elevated"
          >
            <ExternalLink size={14} strokeWidth={2} aria-hidden="true" />
            Chaîne YouTube
          </a>
        ) : null}
      </div>
    </header>
  );
}

interface CreatorMetaLineProps {
  playlistsCount: number;
  videosCount: number;
  totalDurationSeconds: number;
  uniqueGamesCount: number;
}

/** Ligne meta éditoriale : N playlists · M vidéos · ~Xh cumulés · K jeux.
 *  Format compact, tabular-nums pour alignement. */
function CreatorMetaLine({
  playlistsCount,
  videosCount,
  totalDurationSeconds,
  uniqueGamesCount,
}: CreatorMetaLineProps) {
  const parts = [
    `${playlistsCount} playlist${playlistsCount > 1 ? "s" : ""}`,
    `${videosCount} vidéo${videosCount > 1 ? "s" : ""}`,
    totalDurationSeconds > 0 ? `~${formatDurationLong(totalDurationSeconds)} cumulées` : null,
    `${uniqueGamesCount} jeu${uniqueGamesCount > 1 ? "x" : ""}`,
  ].filter(Boolean);

  return (
    <p className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm text-text-muted tabular-nums sm:justify-start">
      {parts.map((part, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: stats parts are static positions
        <span key={i} className="flex items-center gap-3">
          {i > 0 ? <span className="text-text-dim" aria-hidden="true">·</span> : null}
          <span>{part}</span>
        </span>
      ))}
    </p>
  );
}
