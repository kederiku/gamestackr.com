/**
 * Section lettrée A-Z de `/franchises` — header sticky + grille de FranchisesIndexListCard.
 *
 * WHY : équivalent franchise de `StudiosIndexLetterSection`. Groupage
 *   alphabétique pour faciliter le scan (l'utilisateur cherche "The
 *   Witcher" → saute à la lettre T). Header sticky sous le Header global.
 *   Filtrage SEO-friendly : cards non-matchées `hidden` (display:none)
 *   mais conservées dans le DOM pour le maillage interne — Google les
 *   voit toujours. Section entière cachée si zéro match dans le groupe.
 * STRUCTURE :
 *   - Wrapper avec class conditionnelle `hidden` si filtré et zéro match
 *   - h3 sticky `top-16` (sous Header global h-16). Letter row signature :
 *     lettre gradient brand + dot accent solid + ligne subtile + count mono
 *   - `<ul>` grid responsive 1-3 cols de `FranchisesIndexListCard`
 *   - Chaque `<li>` peut être individuellement `hidden` selon le filtre
 * DEPS : props `letter` + `franchises` + `matchesSearch` (callback) +
 *   `hasSearch`, `cn`, sous-composant `FranchisesIndexListCard`.
 */

import type { components } from "@gamestackr/api-types";
import { letterToSectionId } from "@/components/TaxonomyLetterNav";
import { cn } from "@/lib/cn";
import { FranchisesIndexListCard } from "./FranchisesIndexListCard";

type Franchise = components["schemas"]["Franchise"];

interface FranchisesIndexLetterSectionProps {
  letter: string;
  franchises: ReadonlyArray<Franchise & { slug: string }>;
  matchesSearch: (f: Franchise & { slug: string }) => boolean;
  hasSearch: boolean;
}

export function FranchisesIndexLetterSection({
  letter,
  franchises,
  matchesSearch,
  hasSearch,
}: FranchisesIndexLetterSectionProps) {
  const visibleCount = hasSearch
    ? franchises.filter(matchesSearch).length
    : franchises.length;
  return (
    <div
      id={letterToSectionId(letter)}
      className={cn("mb-10", hasSearch && visibleCount === 0 && "hidden")}
    >
      {/* Letter row — lettre big gradient brand + dot accent + rule + count.
       *  Pas sticky : la `TaxonomyLetterNav` au-dessus de la page reste
       *  sticky avec la search bar et couvre la nav A-Z. La row ici reste
       *  un séparateur visuel inline (signature gradient unique de la
       *  page). `scroll-padding-top: 120px` global cale la row sous la
       *  sticky bar au clic LetterNav. */}
      <h3 className="mb-5 flex items-center gap-3 py-3">
        <span className="bg-gradient-to-br from-accent-from to-accent-to bg-clip-text font-display font-semibold text-[34px] text-transparent leading-none -tracking-[0.04em] sm:text-[40px]">
          {letter}
        </span>
        <span
          aria-hidden="true"
          className="size-1.5 shrink-0 rounded-full bg-accent-to"
        />
        <span
          aria-hidden="true"
          className="h-px flex-1 bg-white/[0.06]"
        />
        <span className="shrink-0 font-medium font-mono text-[11px] text-text-dim uppercase tabular-nums tracking-[0.1em]">
          {visibleCount} franchise{visibleCount > 1 ? "s" : ""}
        </span>
      </h3>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {franchises.map((franchise) => (
          <li
            key={franchise.id}
            className={cn(hasSearch && !matchesSearch(franchise) && "hidden")}
          >
            <FranchisesIndexListCard franchise={franchise} />
          </li>
        ))}
      </ul>
    </div>
  );
}
