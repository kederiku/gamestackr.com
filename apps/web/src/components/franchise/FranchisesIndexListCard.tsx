import type { components } from "@gamestackr/api-types";
import { pluralize } from "@gamestackr/utils";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router";
import { formatYearRange } from "./formatYearRange";

type Franchise = components["schemas"]["Franchise"];

interface FranchisesIndexListCardProps {
  franchise: Franchise & { slug: string };
}

export function FranchisesIndexListCard({ franchise }: FranchisesIndexListCardProps) {
  const yearRange = formatYearRange(franchise.first_release_year, franchise.last_release_year);

  return (
    <Link
      to={`/franchises/${franchise.slug}`}
      className="card-interactive group/row flex h-full items-center gap-3 p-3"
    >
      <div className="min-w-0 flex-1">
        <p className="wrap-anywhere font-semibold text-sm group-hover/row:text-accent">
          {franchise.name}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-text-dim text-xs tabular-nums">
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
      <ChevronRight
        className="shrink-0 text-text-dim group-hover/row:text-accent"
        size={16}
        aria-hidden
      />
    </Link>
  );
}
