/**
 * Card "Top Studio" pour la section "Les plus prolifiques" de `/studios`.
 *
 * WHY : layout dédié pour mettre en valeur les studios majeurs (top 12 par
 *   games_count). Carré vertical, logo dominant (64×64), nom centré +
 *   count jeux en dessous. Pattern "shelf" Steam featured / Letterboxd
 *   curated.
 * STRUCTURE :
 *   - `<Link>` wrapper rounded-xl border + hover lift
 *   - Logo 64×64 en `<img>` direct si `logo_url`, sinon placeholder initiale
 *   - Bloc texte centré : nom (line-clamp-2) + count jeux
 * DEPS : props `studio` (Company avec slug garanti), `Link` react-router.
 */

import type { components } from "@gamestackr/api-types";
import { memo } from "react";
import { Link } from "react-router";

type Company = components["schemas"]["Company"];

interface StudiosIndexTopCardProps {
  studio: Company & { slug: string };
}

function StudiosIndexTopCardImpl({ studio }: StudiosIndexTopCardProps) {
  return (
    <Link
      to={`/studios/${studio.slug}`}
      className="group/card flex flex-col items-center gap-3 rounded-xl border border-bg-divider/30 bg-bg-elevated/60 p-4 text-center transition-all hover:-translate-y-0.5 hover:border-bg-divider/60 hover:bg-bg-elevated hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-to/60"
    >
      <div className="flex size-16 items-center justify-center overflow-hidden rounded-lg bg-bg-elevated ring-1 ring-bg-divider/40">
        {studio.logo_url ? (
          <img
            src={studio.logo_url}
            alt=""
            className="size-full object-contain"
            loading="lazy"
          />
        ) : (
          <span className="font-semibold text-2xl text-text-dim">
            {studio.name.charAt(0).toUpperCase()}
          </span>
        )}
      </div>
      <div className="min-w-0">
        <p className="line-clamp-2 font-semibold text-sm text-text leading-tight">
          {studio.name}
        </p>
        <p className="mt-1 text-text-dim text-xs tabular-nums">
          {studio.games_count} jeu{studio.games_count > 1 ? "x" : ""}
        </p>
      </div>
    </Link>
  );
}

export const StudiosIndexTopCard = memo(StudiosIndexTopCardImpl);
