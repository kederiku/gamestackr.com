import type { components } from "@gamestackr/api-types";
import { formatDurationLong } from "@gamestackr/utils";

type Creator = components["schemas"]["Creator"];

interface CreatorStatBannerProps {
  creator: Creator;
}

/**
 * Stats inline sous le hero creator — `[5 PLAYLISTS] [25 VIDÉOS] [30H DURÉE] [12 JEUX]`.
 *
 * WHY : jumeau du `StudioStatBanner`. Signal de richesse immédiat à
 *   l'arrivée sur la fiche creator. Sans ces stats, l'utilisateur doit
 *   scroller pour saisir l'ampleur du compte (un creator à 5 playlists
 *   vs 200 vidéos, ça ne se devine pas). Pas de wrapper card — stats
 *   étalées sur toute la largeur du hero, séparées du bloc supérieur
 *   par une ligne fine `border-t`. Pattern Letterboxd / Wikipedia
 *   factbox.
 *
 *   Graceful : si **toutes** les stats sont à 0 (creator vide / pas
 *   encore seedé), la section ne se rend pas. Chaque stat individuelle
 *   à 0 est aussi masquée (cohérent avec StudioStatBanner).
 *
 *   `<dl>` sémantique (term/definition) — le SR annonce "playlists :
 *   5, vidéos : 25, durée : 30 heures, jeux : 12".
 * STRUCTURE :
 *   - Wrapper `<dl>` avec `border-t` séparateur + padding-top
 *   - Array `stats[]` filtré sur count > 0
 *   - Chaque stat = chiffre big display tabular-nums + label mono dim
 *   - La durée affiche `formatDurationLong(seconds)` (ex: "30h 15min")
 * DEPS : props `creator` (API Creator), `formatDurationLong` (lib/duration).
 */
export function CreatorStatBanner({ creator }: CreatorStatBannerProps) {
  // Tous les counts viennent du CreatorSerializer backend. `null` (champ
  // pas annoté pour ce contexte) = on traite comme 0 et on n'affiche pas.
  const playlistsCount = creator.playlists_count ?? 0;
  const videosCount = creator.videos_count ?? 0;
  const totalDurationSeconds = creator.total_duration_seconds ?? 0;
  const uniqueGamesCount = creator.unique_games_count ?? 0;

  const stats = [
    { label: "Playlists", value: playlistsCount > 0 ? String(playlistsCount) : null },
    { label: "Vidéos", value: videosCount > 0 ? String(videosCount) : null },
    {
      label: "Durée",
      value: totalDurationSeconds > 0 ? formatDurationLong(totalDurationSeconds) : null,
    },
    { label: "Jeux", value: uniqueGamesCount > 0 ? String(uniqueGamesCount) : null },
  ].filter((s): s is { label: string; value: string } => s.value !== null);

  if (stats.length === 0) return null;

  return (
    <dl className="flex flex-wrap items-start gap-x-10 gap-y-6 border-white/[0.06] border-t pt-8 sm:gap-x-12">
      {stats.map((s) => (
        <div key={s.label} className="flex flex-col gap-1">
          <dt className="sr-only">{s.label}</dt>
          <dd className="font-display font-semibold text-[28px] text-text leading-none -tracking-[0.02em] tabular-nums sm:text-[32px]">
            {s.value}
          </dd>
          <dd
            className="font-medium font-mono text-[11px] text-text-dim uppercase tracking-[0.12em]"
            aria-hidden="true"
          >
            {s.label}
          </dd>
        </div>
      ))}
    </dl>
  );
}
