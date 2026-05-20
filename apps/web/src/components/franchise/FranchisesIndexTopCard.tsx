import type { components } from "@gamestackr/api-types";
import { Link } from "react-router";

type Franchise = components["schemas"]["Franchise"];

interface FranchisesIndexTopCardProps {
  franchise: Franchise & { slug: string };
}

/**
 * Card visuelle pour le top 12 de la page d'index `/franchises`.
 *
 * WHY : équivalent franchise de `StudiosIndexTopCard`. Les franchises n'ont
 *   pas de logo, donc l'identité visuelle vient d'un badge initiale +
 *   gradient emerald-teal (cohérent avec le code couleur "franchise" du
 *   GlobalSearch modal). Year range + count en meta secondaire.
 * STRUCTURE : Link wrapper rounded-card → InitialBadge 64×64 + nom +
 *   meta (year range · games_count).
 */
export function FranchisesIndexTopCard({ franchise }: FranchisesIndexTopCardProps) {
  const initial = franchise.name.charAt(0).toUpperCase();
  const yearRange = formatYearRange(
    franchise.first_release_year,
    franchise.last_release_year,
  );

  return (
    <Link
      to={`/franchises/${franchise.slug}`}
      className="group/card flex flex-col items-center gap-3 rounded-xl border border-bg-divider/30 bg-bg-elevated/60 p-4 text-center transition-all hover:-translate-y-0.5 hover:border-bg-divider/60 hover:bg-bg-elevated hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-to/60"
    >
      {/* Badge initiale + gradient emerald-teal (sémantique "franchise"
       *  cohérente avec GlobalSearch.InitialBadge). Ring subtil pour
       *  donner du relief sur le fond bg-elevated. */}
      <div
        aria-hidden="true"
        className="flex size-16 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500/80 to-teal-600/80 font-bold text-2xl text-white ring-1 ring-white/10"
      >
        {initial}
      </div>
      <div className="min-w-0">
        <p className="line-clamp-2 font-semibold text-sm text-text leading-tight">
          {franchise.name}
        </p>
        <p className="mt-1 flex flex-wrap items-center justify-center gap-x-1.5 text-text-dim text-xs tabular-nums">
          {yearRange ? <span>{yearRange}</span> : null}
          {yearRange ? <span aria-hidden="true">·</span> : null}
          <span>
            {franchise.games_count} jeu{franchise.games_count > 1 ? "x" : ""}
          </span>
        </p>
      </div>
    </Link>
  );
}

/** Formate une portée temporelle de franchise pour l'affichage.
 *  Retourne null si pas de données. Single-year si first == last. */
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
