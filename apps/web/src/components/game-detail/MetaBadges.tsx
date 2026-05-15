import type { components } from "@gamestackr/api-types";
import { ShieldAlert } from "lucide-react";
import { Link } from "react-router";
import { cn } from "@/lib/cn";

type GameAgeRating = components["schemas"]["GameAgeRatingNested"];

type Size = "sm" | "md";

interface MetaBadgesProps {
  ageRatings: readonly GameAgeRating[];
  /** "sm" (défaut) : mini-badges discrets (logo 14px, padding compact) pour
   *  les lignes meta inline. "md" : badges plus présents (logo 24px) pour
   *  la sidebar méta de la fiche jeu, où ils sont une info principale. */
  size?: Size;
}

const SIZE_TOKENS: Record<Size, { container: string; image: string; icon: number; gap: string }> = {
  sm: { container: "px-1.5 py-0.5 text-xs", image: "size-3.5", icon: 11, gap: "gap-1" },
  md: { container: "px-2 py-1 text-sm", image: "size-5", icon: 14, gap: "gap-1.5" },
};

/** Badges des classifications (PEGI, USK, ESRB...). En `size="sm"` (défaut)
 * ils sont compacts et tiennent en ligne sous un titre. En `size="md"` ils
 * sont assez gros pour servir de bloc autonome dans une sidebar méta.
 *
 * Chaque badge est cliquable vers `/age-ratings/<slug>` (page hub qui liste
 * tous les jeux de cette classification — maillage interne SEO + navigation).
 *
 * Le détail complet (descriptors, organisme, label long) est dans la section
 * Détails. */
export function MetaBadges({ ageRatings, size = "sm" }: MetaBadgesProps) {
  if (ageRatings.length === 0) return null;
  const tokens = SIZE_TOKENS[size];
  return (
    <div className={cn("flex flex-wrap items-center", size === "sm" ? "gap-1.5" : "gap-2")}>
      {ageRatings.map((r) => (
        <Link
          key={`${r.age_rating.organization.code}-${r.age_rating.code}`}
          to={`/age-ratings/${r.age_rating.slug}`}
          className={cn(
            "inline-flex items-center rounded bg-bg-elevated/60 text-text-muted ring-1 ring-bg-divider/40 transition-colors hover:bg-bg-elevated hover:text-text hover:ring-bg-divider",
            tokens.container,
            tokens.gap,
          )}
          title={`${r.age_rating.organization.code} ${r.age_rating.code}`}
        >
          {r.age_rating.image ? (
            <img src={r.age_rating.image} alt="" className={cn("rounded-sm", tokens.image)} />
          ) : (
            <ShieldAlert size={tokens.icon} className="text-text-dim" />
          )}
          <span className="font-medium">{r.age_rating.label}</span>
        </Link>
      ))}
    </div>
  );
}
