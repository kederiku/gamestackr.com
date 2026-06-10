/**
 * Section lettrée A-Z des pages d'index riches (/studios, /franchises) —
 * letter row signature + grille de cards.
 *
 * WHY : groupage alphabétique pour faciliter le scan (l'utilisateur cherche
 *   "Naughty Dog" → saute à la lettre N). Filtrage SEO-friendly : quand une
 *   recherche est active, les items non-matchés sont `hidden` (display:none)
 *   mais restent dans le DOM — Google les voit toujours pour le maillage
 *   interne. Toute la section se cache si aucun match dans le groupe.
 *   Générique sur le type d'item (audit B3) : seuls le libellé du compteur
 *   et la leaf card diffèrent entre studios et franchises — injectés via
 *   `countLabel` / `renderCard` (leaf cards volontairement non générifiées,
 *   choix d'équipe).
 * STRUCTURE :
 *   - Wrapper avec class conditionnelle `hidden` si filtré et zéro match
 *   - h3 letter row : lettre gradient brand + dot accent solid + ligne
 *     subtile + count mono. Pas sticky : la `TaxonomyLetterNav` au-dessus
 *     reste sticky avec la search bar et couvre la nav A-Z ; le
 *     `scroll-padding-top: 120px` global (cf. globals.css) cale la row sous
 *     la sticky bar au clic LetterNav.
 *   - `<ul>` grid responsive 1-3 cols ; chaque `<li>` peut être
 *     individuellement `hidden` selon le filtre
 * DEPS : `letterToSectionId`, `cn`, `renderCard` (leaf card du caller).
 */

import { pluralize } from "@gamestackr/utils";
import type { ReactNode } from "react";
import { letterToSectionId } from "@/components/TaxonomyLetterNav";
import { cn } from "@/lib/cn";

interface IndexLetterSectionProps<T extends { id: number }> {
  letter: string;
  items: ReadonlyArray<T>;
  matchesSearch: (item: T) => boolean;
  hasSearch: boolean;
  /** Libellé singulier du compteur ("studio", "franchise") — pluriel en "s". */
  countLabel: string;
  /** Leaf card spécifique à la page (rendue dans chaque `<li>`). */
  renderCard: (item: T) => ReactNode;
}

export function IndexLetterSection<T extends { id: number }>({
  letter,
  items,
  matchesSearch,
  hasSearch,
  countLabel,
  renderCard,
}: IndexLetterSectionProps<T>) {
  const visibleCount = hasSearch ? items.filter(matchesSearch).length : items.length;
  return (
    <div
      id={letterToSectionId(letter)}
      className={cn("mb-10", hasSearch && visibleCount === 0 && "hidden")}
    >
      <h3 className="mb-5 flex items-center gap-3 py-3">
        <span className="bg-gradient-to-br from-accent-from to-accent-to bg-clip-text font-display font-semibold text-[34px] text-transparent leading-none -tracking-[0.04em] sm:text-[40px]">
          {letter}
        </span>
        {/* Marker pattern : dot accent solid + ligne subtile unie. Le
         *  gradient est réservé à la lettre seule pour ne pas diluer la
         *  signature visuelle. */}
        <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-accent-to" />
        <span aria-hidden="true" className="h-px flex-1 bg-white/[0.06]" />
        <span className="shrink-0 font-medium font-mono text-[11px] text-text-dim uppercase tabular-nums tracking-[0.1em]">
          {visibleCount} {pluralize(visibleCount, countLabel)}
        </span>
      </h3>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <li key={item.id} className={cn(hasSearch && !matchesSearch(item) && "hidden")}>
            {renderCard(item)}
          </li>
        ))}
      </ul>
    </div>
  );
}
