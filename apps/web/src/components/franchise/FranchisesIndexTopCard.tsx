import type { components } from "@gamestackr/api-types";
import { pluralize } from "@gamestackr/utils";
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
 *   gradient brand (accent-from → accent-to). Pattern card unifié aligné
 *   sur le DS (bg-bg-card/70 + border subtle + halo au hover).
 * STRUCTURE : Link wrapper rounded-card → badge initiale 72×72 + nom +
 *   year range + stat games en bas avec border-top.
 */
export function FranchisesIndexTopCard({ franchise }: FranchisesIndexTopCardProps) {
  const initial = franchise.name.charAt(0).toUpperCase();
  const yearRange = formatYearRange(franchise.first_release_year, franchise.last_release_year);

  return (
    <Link
      to={`/franchises/${franchise.slug}`}
      className="card-interactive group/card relative flex flex-col items-center gap-3 overflow-hidden p-5 text-center hover:-translate-y-0.5"
    >
      {/* Halo accent top au hover — signature "premium" cohérente avec
       *  StudiosIndexTopCard. Caché par défaut, fade-in 300ms. */}
      <span
        aria-hidden="true"
        className="-translate-x-1/2 pointer-events-none absolute top-0 left-1/2 h-[60px] w-[120px] bg-gradient-to-b from-accent-to/15 to-transparent opacity-0 blur-xl transition-opacity duration-300 group-hover/card:opacity-100"
      />

      {/* Badge initiale gradient brand (accent-from → accent-to) — cohérent
       *  avec le logo mark Header/Footer. Ring subtile pour décoller du
       *  fond + accentué au hover. */}
      <div
        aria-hidden="true"
        className="relative flex size-[72px] items-center justify-center rounded-xl bg-gradient-to-br from-accent-from to-accent-to font-display font-semibold text-[28px] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] ring-1 ring-white/10 transition-[box-shadow] group-hover/card:ring-white/20"
      >
        {initial}
      </div>

      <div className="relative min-w-0">
        <p className="line-clamp-2 font-display font-semibold text-[13px] text-text leading-tight -tracking-[0.005em]">
          {franchise.name}
        </p>
        {yearRange ? (
          <p className="mt-1 truncate font-mono text-[10px] text-text-dim tabular-nums tracking-[0.02em]">
            {yearRange}
          </p>
        ) : null}
      </div>

      {/* Stat games_count en bas — chiffre `font-display` + label mono
       *  uppercase dim. Pattern signature "fact panel" cohérent avec
       *  StudiosIndexTopCard / HeroStat. */}
      <div className="relative flex items-baseline gap-1.5 border-white/[0.05] border-t pt-3">
        <span className="font-display font-semibold text-[18px] text-text leading-none -tracking-[0.01em] tabular-nums">
          {franchise.games_count}
        </span>
        <span className="font-medium font-mono text-[10px] text-text-dim uppercase tracking-[0.1em]">
          {pluralize(franchise.games_count, "jeu", "jeux")}
        </span>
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
