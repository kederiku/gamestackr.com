import type { components } from "@gamestackr/api-types";
import { ShieldAlert } from "lucide-react";
import { Link } from "react-router";

type GameAgeRating = components["schemas"]["GameAgeRatingNested"];

interface MetaBadgesProps {
  ageRatings: readonly GameAgeRating[];
}

/** Mini-badges des classifications (PEGI, USK, ESRB...) affichés en ligne sous
 * le titre du jeu. Visuel discret : logo + code court (ex: "PEGI 18"). Si pas
 * d'image, fallback icône.
 *
 * Chaque badge est cliquable vers `/age-ratings/<slug>` (page hub qui liste
 * tous les jeux de cette classification — maillage interne SEO + navigation).
 *
 * Le détail complet (descriptors, organisme, label long) est dans le tab
 * Versions. */
export function MetaBadges({ ageRatings }: MetaBadgesProps) {
  if (ageRatings.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {ageRatings.map((r) => (
        <Link
          key={`${r.age_rating.organization.code}-${r.age_rating.code}`}
          to={`/age-ratings/${r.age_rating.slug}`}
          className="inline-flex items-center gap-1 rounded bg-bg-elevated/60 px-1.5 py-0.5 text-text-muted text-xs ring-1 ring-bg-divider/40 transition-colors hover:bg-bg-elevated hover:text-text hover:ring-bg-divider"
          title={`${r.age_rating.organization.code} ${r.age_rating.code}`}
        >
          {r.age_rating.image ? (
            <img src={r.age_rating.image} alt="" className="size-3.5 rounded-sm" />
          ) : (
            <ShieldAlert size={11} className="text-text-dim" />
          )}
          <span className="font-medium">{r.age_rating.label}</span>
        </Link>
      ))}
    </div>
  );
}
