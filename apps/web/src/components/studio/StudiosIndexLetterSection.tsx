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
import { letterToSectionId } from "@/components/TaxonomyLetterNav";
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
    <div
      id={letterToSectionId(letter)}
      className={cn("mb-10", hasSearch && visibleCount === 0 && "hidden")}
    >
      {/* Letter row — lettre big gradient + dot accent + rule + count.
       *  Pas sticky : la `TaxonomyLetterNav` au-dessus reste sticky avec
       *  la search bar et couvre la navigation A-Z. La row ici reste un
       *  séparateur visuel inline (pattern Letterboxd / Dribbble), avec
       *  un `scroll-margin-top` géré globalement via `scroll-padding-top:
       *  120px` (cf. globals.css:131) pour que le clic LetterNav cale
       *  la row sous la sticky bar. */}
      <h3 className="mb-5 flex items-center gap-3 py-3">
        <span className="bg-gradient-to-br from-accent-from to-accent-to bg-clip-text font-display font-semibold text-[34px] text-transparent leading-none -tracking-[0.04em] sm:text-[40px]">
          {letter}
        </span>
        {/* Marker pattern : dot accent solid + ligne subtile unie. Le
         *  gradient est réservé à la lettre seule pour ne pas diluer la
         *  signature visuelle. */}
        <span
          aria-hidden="true"
          className="size-1.5 shrink-0 rounded-full bg-accent-to"
        />
        <span
          aria-hidden="true"
          className="h-px flex-1 bg-white/[0.06]"
        />
        <span className="shrink-0 font-medium font-mono text-[11px] text-text-dim uppercase tabular-nums tracking-[0.1em]">
          {visibleCount} studio{visibleCount > 1 ? "s" : ""}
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
