import type { components } from "@gamestackr/api-types";
import { ShieldAlert } from "lucide-react";
import { useState } from "react";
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

const SIZE_TOKENS: Record<Size, { container: string; image: string; gap: string }> = {
  sm: { container: "px-1.5 py-0.5 text-xs", image: "size-3.5", gap: "gap-1" },
  md: { container: "min-h-9 px-2 py-1 text-sm", image: "size-5", gap: "gap-1.5" },
};

/**
 * Badges classifications d'âge (PEGI / USK / ESRB / CERO) — pills cliquables.
 *
 * WHY : signal visuel rapide du rating d'un jeu sur 2 tailles selon le
 *   contexte :
 *   - `sm` (default) : mini-badges discrets, padding compact, pour les meta
 *     lines inline sous un titre (`GameHero` sous le H1, listings cards)
 *   - `md` : badges plus présents avec logo 24px, pour la sidebar méta
 *     (`GameMetaSidebar` où ils sont une info principale)
 *   Chaque badge linke vers `/age-ratings/<slug>` (maillage SEO + navigation
 *   "voir tous les jeux PEGI 18"). Le détail complet (descriptors violence/
 *   langage/etc.) vit dans la section Détails — ici on a juste le
 *   pictogramme + label court pour une lecture rapide.
 * STRUCTURE :
 *   - `SIZE_TOKENS` interne : mapping taille → classes Tailwind cohérentes
 *     (container padding, image size, icône fallback size, gap interne)
 *   - Boucle sur `ageRatings`, génère 1 `<Link>` par rating
 *   - Image officielle PEGI/ESRB/etc. si `r.age_rating.image` présent,
 *     sinon icône `ShieldAlert` Lucide en fallback
 *   - `title` attribute = "ORG CODE" (ex: "PEGI 18") pour tooltip natif
 *   - Hover : bg élevé + ring renforcé + text plus contrasté
 * DEPS : props `ageRatings` (GameAgeRatingNested[] depuis API), `cn`, `Link`
 *   react-router, icône Lucide `ShieldAlert`.
 */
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
            "inline-flex items-center rounded-button bg-bg-chip text-text-muted transition-colors hover:bg-bg-chip-active hover:text-text",
            tokens.container,
            tokens.gap,
          )}
          title={`${r.age_rating.organization.code} ${r.age_rating.code}`}
        >
          <RatingIcon image={r.age_rating.image} className={tokens.image} />
          <span className="font-medium">{r.age_rating.label}</span>
        </Link>
      ))}
    </div>
  );
}

/** Le libellé de la classification est toujours affiché à côté. */
export function RatingIcon({ image, className }: { image?: string | null; className: string }) {
  const [unavailable, setUnavailable] = useState<string>();
  if (!image || image === unavailable) {
    return <ShieldAlert aria-hidden className={cn("shrink-0 text-text-dim", className)} />;
  }
  return (
    <img
      src={image}
      alt=""
      onError={() => setUnavailable(image)}
      className={cn("shrink-0 rounded-sm object-contain", className)}
    />
  );
}
