import { pluralize } from "@gamestackr/utils";
import { TaxonomyLetterNav } from "@/components/TaxonomyLetterNav";
import { TaxonomySearchField } from "@/components/TaxonomySearchField";
import { normalizeSearch } from "@/lib/useIndexSearch";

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
    <div className="sticky top-16 z-30 border-bg-divider border-y bg-bg">
      <div className="page-shell py-2.5">
        <div className="flex items-center gap-2 lg:gap-4 xl:gap-6">
          <TaxonomySearchField
            value={searchInput}
            onChange={onSearchChange}
            placeholder={placeholder}
            ariaLabel={ariaLabel}
            className="max-w-none lg:max-w-64 xl:max-w-xs"
          />
          <TaxonomyLetterNav availableLetters={availableLetters} />
        </div>
        <p
          role="status"
          aria-busy={deferredSearch !== normalizeSearch(searchInput)}
          className={deferredSearch ? "text-meta mt-1 truncate" : "sr-only"}
        >
          {matchCount} {pluralize(matchCount, "résultat")}
          {deferredSearch && ` pour « ${searchInput} »`}
        </p>
      </div>
    </div>
  );
}
