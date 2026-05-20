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
 *   - h3 sticky `top-14` (sous Header) avec lettre gradient + count visible
 *   - `<ul>` grid responsive 1-3 cols de `FranchisesIndexListCard`
 *   - Chaque `<li>` peut être individuellement `hidden` selon le filtre
 * DEPS : props `letter` + `franchises` + `matchesSearch` (callback) +
 *   `hasSearch`, `cn`, sous-composant `FranchisesIndexListCard`.
 */

import type { components } from "@gamestackr/api-types";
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
    <div className={cn("mb-8", hasSearch && visibleCount === 0 && "hidden")}>
      <h3 className="sticky top-14 z-10 mb-3 border-bg-divider/40 border-b bg-bg/75 py-2 font-bold text-2xl text-text backdrop-blur-xl">
        <span className="bg-gradient-to-r from-accent-from to-accent-to bg-clip-text text-transparent">
          {letter}
        </span>
        <span className="ml-2 font-normal text-text-dim text-sm tabular-nums">
          {visibleCount}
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
