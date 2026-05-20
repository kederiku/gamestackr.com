/**
 * Section lettrée A-Z de `/studios` — header sticky + grille de StudiosIndexListCard.
 *
 * WHY : groupage alphabétique pour faciliter le scan (l'utilisateur cherche
 *   "Naughty Dog" → saute à la lettre N). Header sticky sous le Header
 *   global pour rester visible pendant le scroll de la section.
 *   Filtrage SEO-friendly : quand une recherche est active, les studios
 *   non-matchés sont `hidden` (display:none) mais restent dans le DOM —
 *   Google les voit toujours pour le maillage interne. Toute la section
 *   se cache si aucun match dans le groupe.
 * STRUCTURE :
 *   - Wrapper avec class conditionnelle `hidden` si filtré et zéro match
 *   - h3 sticky `top-14` (sous Header) avec lettre gradient + count visible
 *   - `<ul>` grid responsive 1-3 cols de `StudiosIndexListCard`
 *   - Chaque `<li>` peut être individuellement `hidden` selon le filtre
 * DEPS : props `letter` + `studios` + `matchesSearch` (callback) + `hasSearch`,
 *   `cn`, sous-composant `StudiosIndexListCard`.
 */

import type { components } from "@gamestackr/api-types";
import { cn } from "@/lib/cn";
import { StudiosIndexListCard } from "./StudiosIndexListCard";

type Company = components["schemas"]["Company"];

interface StudiosIndexLetterSectionProps {
  letter: string;
  studios: ReadonlyArray<Company & { slug: string }>;
  matchesSearch: (s: Company & { slug: string }) => boolean;
  hasSearch: boolean;
}

export function StudiosIndexLetterSection({
  letter,
  studios,
  matchesSearch,
  hasSearch,
}: StudiosIndexLetterSectionProps) {
  const visibleCount = hasSearch ? studios.filter(matchesSearch).length : studios.length;
  return (
    <div className={cn("mb-8", hasSearch && visibleCount === 0 && "hidden")}>
      {/* Letter header sticky : reste accroché sous le Header (z-40) +
       *  GameSectionNav-equivalent absent ici, mais le scroll-padding-top
       *  global (120px) garantit qu'on ne saute pas dessous. */}
      <h3 className="sticky top-14 z-10 mb-3 border-bg-divider/40 border-b bg-bg/75 py-2 font-bold text-2xl text-text backdrop-blur-xl">
        <span className="bg-gradient-to-r from-accent-from to-accent-to bg-clip-text text-transparent">
          {letter}
        </span>
        <span className="ml-2 font-normal text-text-dim text-sm tabular-nums">
          {visibleCount}
        </span>
      </h3>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {studios.map((studio) => (
          <li
            key={studio.id}
            className={cn(hasSearch && !matchesSearch(studio) && "hidden")}
          >
            <StudiosIndexListCard studio={studio} />
          </li>
        ))}
      </ul>
    </div>
  );
}
