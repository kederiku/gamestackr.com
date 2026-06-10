import type { components } from "@gamestackr/api-types";
import { pluralize } from "@gamestackr/utils";
import { Link } from "react-router";

type Franchise = components["schemas"]["Franchise"];

interface FranchisesIndexListCardProps {
  franchise: Franchise & { slug: string };
}

/**
 * Card horizontale fine pour la liste A-Z de la page d'index `/franchises`.
 *
 * WHY : équivalent franchise de `StudiosIndexListCard`. Pas de logo donc
 *   on remplace par un badge initiale 40×40 (gradient brand) pour donner
 *   une signature visuelle scannable. Pattern card unifié DS (bg-bg-card/70
 *   + border subtle + hover-lift).
 * STRUCTURE : Link wrapper → badge initiale 40×40 + bloc texte (nom +
 *   meta single-line en mono). Pas de status badge (les franchises n'ont
 *   pas ce concept).
 */
export function FranchisesIndexListCard({ franchise }: FranchisesIndexListCardProps) {
  const initial = franchise.name.charAt(0).toUpperCase();
  const yearRange = formatYearRange(franchise.first_release_year, franchise.last_release_year);

  return (
    <Link
      to={`/franchises/${franchise.slug}`}
      className="card-interactive group/row flex items-center gap-3 px-3.5 py-3 hover:-translate-y-px"
    >
      <div
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-accent-from to-accent-to font-display font-semibold text-[14px] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] ring-1 ring-white/10 transition-[box-shadow] group-hover/row:ring-white/20"
      >
        {initial}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-display font-semibold text-[14px] text-text -tracking-[0.005em]">
          {franchise.name}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-text-dim tabular-nums tracking-[0.02em]">
          {yearRange ? <span>{yearRange}</span> : null}
          {yearRange && franchise.games_count > 0 ? (
            <span aria-hidden="true" className="text-text-faint">
              ·
            </span>
          ) : null}
          {franchise.games_count > 0 ? (
            <span>
              {franchise.games_count} {pluralize(franchise.games_count, "jeu", "jeux")}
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
