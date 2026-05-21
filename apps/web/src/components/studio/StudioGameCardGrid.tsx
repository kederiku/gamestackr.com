import type { components } from "@gamestackr/api-types";
import { Play } from "lucide-react";
import { memo } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/cn";
import { GameImage } from "@/components/GameImage";

type Asset = components["schemas"]["Asset"];

interface StudioGameCardGridProps {
  slug: string;
  name: string;
  assets?: Asset[];
  year?: number | null;
}

/**
 * Variante de `GameCardGrid` pour la fiche studio — aligné sur le DS unifié.
 *
 * WHY : sur une fiche studio, l'utilisateur scanne potentiellement 50+ jeux
 *   regroupés par décennie. Le contexte temporel est crucial pour discriminer
 *   un studio prolifique sur 30 ans (Nintendo, Square Enix). Comme la décennie
 *   parente fait déjà le job de "header temporel", on garde le badge année en
 *   hover (vs always-visible sur GameCardGrid standard) — l'année individuelle
 *   est moins critique quand le groupe la donne déjà.
 * STRUCTURE : pattern card unifié (poster 2:3 + vignette permanente + hover
 *   overlay avec chip year + play mark central + halo accent au hover) →
 *   identique à `GameCardGrid` modulo l'omission du `ageRating` (le studio
 *   ne le passe pas, économise une prop). Title en line-clamp-2 (cohérent
 *   avec la grille browse).
 * PERF : wrappée dans `memo()` — un studio prolifique (Nintendo, Square)
 *   peut afficher 100+ cards sur sa fiche.
 * DEPS : `GameImage` (composant racine), `Link` react-router, `memo` React.
 */
function StudioGameCardGridImpl({ slug, name, assets, year }: StudioGameCardGridProps) {
  return (
    <Link
      to={`/games/${slug}`}
      className={cn(
        "group/card block",
        "transition-transform duration-300 ease-[var(--ease-out)]",
        "hover:-translate-y-1 active:translate-y-0",
      )}
    >
      <div
        className={cn(
          "relative aspect-[2/3] overflow-hidden rounded-card bg-bg-card",
          "shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04),0_0_0_1px_rgba(255,255,255,0.04),0_8px_24px_-10px_rgba(0,0,0,0.6)]",
          "transition-shadow duration-300 ease-[var(--ease-out)]",
          "group-hover/card:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08),0_0_0_1px_rgba(255,255,255,0.12),0_24px_48px_-12px_rgba(0,0,0,0.8),0_0_32px_-8px_var(--color-accent-ring)]",
        )}
      >
        <GameImage
          slug={slug}
          name={name}
          assets={assets}
          aspectRatio="portrait"
          className="size-full rounded-none"
        />

        {/* Vignette permanente pour profondeur + lisibilité texte. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] bg-[linear-gradient(to_top,rgba(0,0,0,0.5)_0%,rgba(0,0,0,0)_35%),radial-gradient(ellipse_at_50%_100%,rgba(0,0,0,0.35),transparent_70%)]"
        />

        {/* Hover overlay — gradient bottom marqué + year chip. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] flex flex-col justify-end p-3 opacity-0 transition-opacity duration-300 group-hover/card:opacity-100"
          style={{
            background:
              "linear-gradient(to top, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0) 55%)",
          }}
        >
          {year ? (
            <span className="self-start rounded-[6px] border border-white/10 bg-black/55 px-1.5 py-0.5 font-medium font-mono text-[10px] text-white tabular-nums tracking-[0.04em] backdrop-blur-md">
              {year}
            </span>
          ) : null}
        </div>

        {/* Play mark center hover. */}
        <span
          aria-hidden="true"
          className={cn(
            "-translate-x-1/2 -translate-y-1/2 pointer-events-none absolute top-1/2 left-1/2 z-[3]",
            "flex size-[52px] items-center justify-center rounded-full bg-white/95 text-bg",
            "opacity-0 scale-[0.6] shadow-[0_8px_32px_rgba(0,0,0,0.5)]",
            "transition-[transform,opacity] duration-300 ease-[var(--ease-spring)]",
            "group-hover/card:scale-100 group-hover/card:opacity-100",
          )}
        >
          <Play size={22} strokeWidth={0} fill="currentColor" />
        </span>
      </div>
      <p className="mt-2.5 line-clamp-2 font-medium text-[13px] text-text leading-[1.35] -tracking-[0.005em]">
        {name}
      </p>
    </Link>
  );
}

export const StudioGameCardGrid = memo(StudioGameCardGridImpl);
