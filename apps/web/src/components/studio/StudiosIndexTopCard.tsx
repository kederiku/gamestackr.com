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
      className="card-interactive group/card relative flex flex-col items-center gap-3 overflow-hidden p-5 text-center hover:-translate-y-0.5"
    >
      {/* Halo accent subtil top quand hover — signature signe "premium" qui
       *  rappelle les game cards. Caché par défaut, fade-in au hover. */}
      <span
        aria-hidden="true"
        className="-translate-x-1/2 pointer-events-none absolute top-0 left-1/2 h-[60px] w-[120px] bg-gradient-to-b from-accent-to/15 to-transparent opacity-0 blur-xl transition-opacity duration-300 group-hover/card:opacity-100"
      />

      <div className="relative flex size-[72px] items-center justify-center overflow-hidden rounded-xl bg-bg-elevated p-2 ring-1 ring-white/[0.06] transition-[box-shadow] group-hover/card:ring-white/15">
        {studio.logo_url ? (
          <img
            src={studio.logo_url}
            alt=""
            className="size-full object-contain"
            loading="lazy"
          />
        ) : (
          <span className="font-display font-semibold text-[28px] text-text-dim">
            {studio.name.charAt(0).toUpperCase()}
          </span>
        )}
      </div>

      <div className="relative min-w-0">
        <p className="line-clamp-2 font-display font-semibold text-[13px] text-text leading-tight -tracking-[0.005em]">
          {studio.name}
        </p>
        {/* Meta ligne : pays + année, mono dim. Évite l'overflow par
         *  truncate global. Skip gracieux si rien à afficher. */}
        {studio.country?.name || studio.founded_year ? (
          <p className="mt-1 truncate font-mono text-[10px] text-text-dim tabular-nums tracking-[0.02em]">
            {[studio.country?.name, studio.founded_year]
              .filter(Boolean)
              .join(" · ")}
          </p>
        ) : null}
      </div>

      {/* Stat games_count en bas — séparée typographiquement comme une
       *  "fact" : chiffre en font-display + "JEUX" en mono uppercase dim.
       *  Pattern similaire aux stat cards du HeroStat. */}
      <div className="relative flex items-baseline gap-1.5 border-white/[0.05] border-t pt-3">
        <span className="font-display font-semibold text-[18px] text-text leading-none -tracking-[0.01em] tabular-nums">
          {studio.games_count}
        </span>
        <span className="font-medium font-mono text-[10px] text-text-dim uppercase tracking-[0.1em]">
          {studio.games_count > 1 ? "jeux" : "jeu"}
        </span>
      </div>
    </Link>
  );
}

export const StudiosIndexTopCard = memo(StudiosIndexTopCardImpl);
