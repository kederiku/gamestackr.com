import type { components } from "@gamestackr/api-types";
import { pluralize } from "@gamestackr/utils";
import { memo } from "react";
import { Link } from "react-router";
import { TaxonomyMark } from "@/components/taxonomy/TaxonomyMark";
import { StudioStatusBadge } from "./StudioStatusBadge";

type Company = components["schemas"]["Company"];

interface StudiosIndexListCardProps {
  studio: Company & { slug: string };
}

function StudiosIndexListCardImpl({ studio }: StudiosIndexListCardProps) {
  return (
    <Link
      to={`/studios/${studio.slug}`}
      className="card-interactive group/row flex h-full items-center gap-3 p-3"
    >
      <TaxonomyMark name={studio.name} logo={studio.logo_url} logoOnly />
      <div className="min-w-0 flex-1">
        <p className="wrap-anywhere font-semibold text-sm group-hover/row:text-accent">
          {studio.name}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-text-dim text-xs tabular-nums">
          {studio.country?.flag_url ? (
            <img
              src={studio.country.flag_url}
              onError={(event) => {
                event.currentTarget.hidden = true;
              }}
              alt={studio.country.name ?? ""}
              className="size-3.5 rounded-[2px]"
              loading="lazy"
            />
          ) : null}
          {studio.founded_year ? (
            <>
              {studio.country?.flag_url ? (
                <span aria-hidden="true" className="text-text-faint">
                  ·
                </span>
              ) : null}
              <span className="tabular-nums">{studio.founded_year}</span>
            </>
          ) : null}
          {studio.games_count > 0 ? (
            <>
              {studio.country?.flag_url || studio.founded_year ? (
                <span aria-hidden="true" className="text-text-faint">
                  ·
                </span>
              ) : null}
              <span className="tabular-nums">
                {studio.games_count} {pluralize(studio.games_count, "jeu", "jeux")}
              </span>
            </>
          ) : null}
        </p>
      </div>
      {studio.status && studio.status !== "ACTIVE" ? (
        <StudioStatusBadge status={studio.status} className="shrink-0" />
      ) : null}
    </Link>
  );
}

export const StudiosIndexListCard = memo(StudiosIndexListCardImpl);
