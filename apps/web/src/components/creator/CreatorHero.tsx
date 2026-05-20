import type { components } from "@gamestackr/api-types";
import { ExternalLink } from "lucide-react";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { formatDurationLong } from "@/lib/duration";

type Creator = components["schemas"]["Creator"];

interface CreatorHeroProps {
  creator: Creator;
}

/**
 * Hero profil créateur — avatar + nom + 4 stats + CTA YouTube.
 *
 * WHY : pattern Letterboxd "Director" — sobre, métadonnées lisibles, CTA
 *   YouTube discret. 4 stats annotées par le `CreatorSerializer` backend
 *   (cf. `CreatorViewSet.get_queryset`). Si `null` (nested ou pas de
 *   playlist visible), pas de fallback inventé — la meta-line s'efface.
 * STRUCTURE :
 *   - Layout : avatar 120px à gauche + bloc texte (mobile centered, desktop
 *     align-left, même rythme vertical via `flex gap`)
 *   - Eyebrow "Creator" + h1 nom + meta-line stats + CTA YouTube
 *   - Sous-composant interne `CreatorMetaLine`
 * DEPS :
 *   - Props : `creator` (API Creator)
 *   - `formatDurationLong` (lib/duration)
 *   - `CreatorAvatar` (composant frère)
 */
export function CreatorHero({ creator }: CreatorHeroProps) {
  const hasStats =
    creator.playlists_count != null &&
    creator.videos_count != null &&
    creator.total_duration_seconds != null &&
    creator.unique_games_count != null;

  return (
    <header className="flex flex-col items-center gap-7 text-center sm:flex-row sm:items-start sm:gap-7 sm:text-left">
      {/* Avatar wrapper : ring subtil + soft shadow → décolle visuellement
       *  du fond plat sans dénaturer (Letterboxd Director treatment). */}
      <div
        className="shrink-0 rounded-full p-1 ring-1 ring-bg-divider/50 shadow-[0_4px_24px_-8px_rgba(0,0,0,0.35)]"
      >
        <CreatorAvatar
          name={creator.name}
          avatarUrl={creator.avatar_url}
          size={120}
        />
      </div>

      {/* Bloc texte : rythme vertical contrôlé par un `flex flex-col gap`
       *  cohérent au lieu de margins ponctuelles. Mobile centré, desktop
       *  aligné gauche — sans casser le rythme. */}
      <div className="flex min-w-0 flex-1 flex-col items-center gap-3 sm:items-start">
        <p className="font-medium text-text-dim text-[11px] uppercase tracking-[0.18em]">
          Creator
        </p>
        <h1 className="font-bold text-text text-3xl leading-[1.1] -tracking-[0.02em] sm:text-4xl">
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
            className="mt-1 inline-flex h-10 items-center gap-2 rounded-button border border-bg-divider/60 bg-bg-elevated/60 px-4 font-medium text-sm text-text transition-colors hover:border-text-dim hover:bg-bg-elevated"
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
    <p className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-sm text-text-muted tabular-nums sm:justify-start">
      {parts.map((part, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: stats parts are static positions
        <span key={i} className="flex items-center gap-2.5">
          {i > 0 ? (
            <span className="text-text-dim/70" aria-hidden="true">
              ·
            </span>
          ) : null}
          <span>{part}</span>
        </span>
      ))}
    </p>
  );
}
