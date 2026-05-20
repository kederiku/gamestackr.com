import type { components } from "@gamestackr/api-types";
import { Link } from "react-router";

type Franchise = components["schemas"]["Franchise"];

interface FranchisesIndexListCardProps {
  franchise: Franchise & { slug: string };
}

/**
 * Card horizontale fine pour la liste A-Z de la page d'index `/franchises`.
 *
 * WHY : équivalent franchise de `StudiosIndexListCard`. Pas de logo donc
 *   on remplace par un badge initiale 40×40 (gradient emerald-teal) pour
 *   donner une signature visuelle scannable. Meta line : year range +
 *   games_count séparés par `·` typo.
 * STRUCTURE : Link wrapper → badge initiale 40×40 + bloc texte (nom +
 *   meta single-line). Hover : ring accent subtil.
 */
export function FranchisesIndexListCard({ franchise }: FranchisesIndexListCardProps) {
  const initial = franchise.name.charAt(0).toUpperCase();
  const yearRange = formatYearRange(
    franchise.first_release_year,
    franchise.last_release_year,
  );

  return (
    <Link
      to={`/franchises/${franchise.slug}`}
      className="group/row flex items-center gap-3 rounded-lg border border-bg-divider/20 bg-bg-elevated/40 px-3 py-2.5 transition-all hover:border-bg-divider/50 hover:bg-bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-to/60"
    >
      <div
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-emerald-500/80 to-teal-600/80 font-bold text-sm text-white ring-1 ring-white/10"
      >
        {initial}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-sm text-text">{franchise.name}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-text-dim text-xs tabular-nums">
          {yearRange ? <span>{yearRange}</span> : null}
          {yearRange && franchise.games_count > 0 ? (
            <span aria-hidden="true">·</span>
          ) : null}
          {franchise.games_count > 0 ? (
            <span>
              {franchise.games_count} jeu{franchise.games_count > 1 ? "x" : ""}
            </span>
          ) : null}
        </p>
      </div>
    </Link>
  );
}

function formatYearRange(
  first: number | null | undefined,
  last: number | null | undefined,
): string | null {
  if (first == null && last == null) return null;
  if (first != null && last != null) {
    if (first === last) return String(first);
    return `${first} → ${last}`;
  }
  return String(first ?? last);
}
