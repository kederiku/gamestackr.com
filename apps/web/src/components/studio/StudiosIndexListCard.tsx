/**
 * Card horizontale "studio" pour la liste A-Z de `/studios`.
 *
 * WHY : densité plus élevée que la card top — 3 cols desktop avec logo
 *   compact (40×40) + nom + meta line (drapeau pays + année + count jeux) +
 *   badge statut si non-ACTIVE. Permet de scanner rapidement 100+ studios
 *   sans scroll excessif. Pattern Wikipedia infobox compact.
 * STRUCTURE :
 *   - `<Link>` wrapper rounded-lg border + hover bg
 *   - Logo 40×40 (img si `logo_url`, sinon initiale text-dim)
 *   - Bloc texte : nom (truncate) + meta line (flag + year + count)
 *   - `StudioStatusBadge` à droite si statut ≠ ACTIVE
 * DEPS : props `studio`, `Link` react-router, `StudioStatusBadge`.
 */

import type { components } from "@gamestackr/api-types";
import { memo } from "react";
import { Link } from "react-router";
import { StudioStatusBadge } from "./StudioStatusBadge";

type Company = components["schemas"]["Company"];

interface StudiosIndexListCardProps {
  studio: Company & { slug: string };
}

function StudiosIndexListCardImpl({ studio }: StudiosIndexListCardProps) {
  return (
    <Link
      to={`/studios/${studio.slug}`}
      className="card-interactive group/row flex items-center gap-3 px-3.5 py-3 hover:-translate-y-px"
    >
      <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-bg-elevated p-1 ring-1 ring-white/[0.06] transition-[box-shadow] group-hover/row:ring-white/15">
        {studio.logo_url ? (
          <img
            src={studio.logo_url}
            alt=""
            className="size-full object-contain"
            loading="lazy"
          />
        ) : (
          <span className="font-display font-semibold text-[14px] text-text-dim">
            {studio.name.charAt(0).toUpperCase()}
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-display font-semibold text-[14px] text-text -tracking-[0.005em]">
          {studio.name}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-text-dim tracking-[0.02em]">
          {studio.country?.flag_url ? (
            <img
              src={studio.country.flag_url}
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
              {(studio.country?.flag_url || studio.founded_year) ? (
                <span aria-hidden="true" className="text-text-faint">
                  ·
                </span>
              ) : null}
              <span className="tabular-nums">
                {studio.games_count} jeu{studio.games_count > 1 ? "x" : ""}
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
