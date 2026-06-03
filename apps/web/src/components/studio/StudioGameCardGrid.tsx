import type { components } from "@gamestackr/api-types";
import { CATEGORY_LABELS } from "@gamestackr/utils";
import { memo } from "react";
import { Link } from "react-router";
import { GameImage } from "@/components/GameImage";
import { cn } from "@/lib/cn";

type Asset = components["schemas"]["Asset"];
type CategoryEnum = components["schemas"]["CategoryEnum"];

interface StudioGameCardGridProps {
  slug: string;
  name: string;
  assets?: Asset[];
  year?: number | null;
  category?: CategoryEnum | null;
}

/**
 * Variante de `GameCardGrid` pour la fiche studio — aligné sur le DS unifié.
 *
 * WHY : sur une fiche studio, l'utilisateur scanne potentiellement 50+ jeux
 *   regroupés par décennie. Visuel strictement identique à `GameCardGrid`
 *   (refonte minimal+ : poster propre, année bas-gauche, chip catégorie
 *   haut-droite si DLC/Extension, lift + ring au hover) — la décennie parente
 *   donne déjà le contexte temporel global, l'année individuelle reste utile
 *   pour discriminer dans la décennie.
 * STRUCTURE : identique à `GameCardGrid` modulo l'absence du `className`
 *   prop (les call sites studio n'en ont pas besoin).
 * PERF : wrappée dans `memo()` — un studio prolifique peut afficher 100+ cards.
 * DEPS : `GameImage`, `Link` react-router, `memo` React, `CATEGORY_LABELS`.
 */
function StudioGameCardGridImpl({ slug, name, assets, year, category }: StudioGameCardGridProps) {
  const categoryLabel = category ? CATEGORY_LABELS[category] : undefined;
  return (
    <Link
      to={`/games/${slug}`}
      className={cn(
        "group/card block",
        "transition-transform duration-200 ease-[var(--ease-out)]",
        "hover:-translate-y-1 active:translate-y-0",
      )}
    >
      <div
        className={cn(
          "relative aspect-[2/3] overflow-hidden rounded-card bg-bg-card",
          "ring-1 ring-white/[0.06]",
          "transition-[box-shadow] duration-200 ease-[var(--ease-out)]",
          "group-hover/card:ring-white/[0.14]",
        )}
      >
        <GameImage
          slug={slug}
          name={name}
          assets={assets}
          aspectRatio="portrait"
          className="size-full rounded-none"
        />

        <div
          aria-hidden="true"
          className="card-vignette pointer-events-none absolute inset-0 z-[1]"
        />

        {categoryLabel ? (
          <span
            data-kind="category"
            className={cn(
              "absolute top-2 right-2 z-[2]",
              "rounded-pill bg-black/55 px-1.5 py-px backdrop-blur-sm",
              "font-medium font-mono text-[10px] text-text uppercase tracking-[0.06em]",
            )}
          >
            {categoryLabel}
          </span>
        ) : null}

        {year ? (
          <span
            aria-hidden="true"
            className={cn(
              "absolute bottom-2 left-2 z-[2]",
              "rounded-pill bg-black/55 px-1.5 py-px backdrop-blur-sm",
              "font-mono text-[10px] text-text tabular-nums tracking-[0.02em]",
            )}
          >
            {year}
          </span>
        ) : null}
      </div>
      <p className="mt-2.5 line-clamp-2 font-medium text-[13px] text-text leading-[1.35] -tracking-[0.005em]">
        {name}
      </p>
    </Link>
  );
}

export const StudioGameCardGrid = memo(StudioGameCardGridImpl);
