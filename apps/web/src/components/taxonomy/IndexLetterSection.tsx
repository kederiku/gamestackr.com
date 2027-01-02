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
  const Heading = hasSearch ? "h2" : "h3";
  return (
    <div hidden={visibleCount === 0} className="mb-8">
      <Heading
        id={letterToSectionId(letter)}
        tabIndex={-1}
        className={cn(
          "mb-3 flex items-center gap-3 rounded-button focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-4",
          hasSearch ? "scroll-mt-10" : "scroll-mt-4",
        )}
      >
        <span className="h-display-lg text-accent">{letter}</span>
        {letter === "#" && <span className="sr-only">Chiffres et symboles</span>}
        <span aria-hidden="true" className="h-px flex-1 bg-bg-divider" />
        <span className="text-meta">
          {visibleCount} {pluralize(visibleCount, countLabel)}
        </span>
      </Heading>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <li key={item.id} hidden={hasSearch && !matchesSearch(item)}>
            {renderCard(item)}
          </li>
        ))}
      </ul>
    </div>
  );
}
