/**
 * Sticky bar des pages d'index riches (/studios, /franchises) — recherche
 * client-side + nav alphabétique + compteur de résultats.
 *
 * WHY : se cale `top-16` sous le Header global (z-50, h-16) avec un z-30 →
 *   reste sous le Header mais au-dessus des letter rows et des cards.
 *   backdrop-blur + border-b reprennent le pattern Header pour une
 *   continuité visuelle. Était dupliquée au caractère près entre
 *   `StudiosIndexPage` et `FranchisesIndexPage` — extraite ici (audit B3).
 *   C'est au parent de n'afficher la bar que s'il a quelque chose à lister
 *   (sur écran vide, pas d'intérêt).
 * STRUCTURE :
 *   - wrapper sticky glass + container max-w
 *   - `TaxonomySearchField` (contrôlé par le parent) + `TaxonomyLetterNav`
 *   - ligne "N résultat(s) pour « q »" quand une recherche est active
 * DEPS : `TaxonomySearchField`, `TaxonomyLetterNav`.
 */

import { pluralize } from "@gamestackr/utils";
import { TaxonomyLetterNav } from "@/components/TaxonomyLetterNav";
import { TaxonomySearchField } from "@/components/TaxonomySearchField";

interface IndexStickyBarProps {
  /** Valeur brute de l'input (contrôlé par le parent). */
  searchInput: string;
  onSearchChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
  /** Lettres ayant une section dans la page (cf. `TaxonomyLetterNav`). */
  availableLetters: ReadonlySet<string>;
  /** Recherche différée trim+lowercase — pilote l'affichage du compteur. */
  deferredSearch: string;
  matchCount: number;
}

export function IndexStickyBar({
  searchInput,
  onSearchChange,
  placeholder,
  ariaLabel,
  availableLetters,
  deferredSearch,
  matchCount,
}: IndexStickyBarProps) {
  return (
    <div className="sticky top-16 z-30 border-bg-divider/40 border-b bg-bg-glass backdrop-blur-xl backdrop-saturate-[1.8]">
      <div className="mx-auto max-w-[1680px] px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-6">
          <TaxonomySearchField
            value={searchInput}
            onChange={onSearchChange}
            placeholder={placeholder}
            ariaLabel={ariaLabel}
            className="md:max-w-sm"
          />
          <TaxonomyLetterNav availableLetters={availableLetters} />
        </div>
        {deferredSearch ? (
          <p className="mt-2 font-mono text-[12px] text-text-muted tabular-nums">
            {matchCount} {pluralize(matchCount, "résultat")} pour «&nbsp;{searchInput}&nbsp;»
          </p>
        ) : null}
      </div>
    </div>
  );
}
