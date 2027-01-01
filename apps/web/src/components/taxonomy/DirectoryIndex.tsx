import { SearchX } from "lucide-react";
import type { ReactNode } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { RetryNotice } from "@/components/LoadMore";
import type { TaxonomyIndexFilter, TaxonomyItem } from "@/lib/useTaxonomyIndexFilter";
import { CatalogHeading } from "./CatalogHeading";
import { IndexLetterSection } from "./IndexLetterSection";
import { IndexStickyBar } from "./IndexStickyBar";
import { IndexTopPanel } from "./IndexTopPanel";

interface DirectoryIndexProps<T extends TaxonomyItem> {
  index: TaxonomyIndexFilter<T>;
  title: string;
  onRetry?: () => void;
  sectionTitle: string;
  breadcrumb: string;
  singular: string;
  searchLabel: string;
  placeholder: string;
  empty: ReactNode;
  noResults: string;
  stats: ReactNode;
  renderRanked: (item: T & { slug: string }) => ReactNode;
  renderCard: (item: T & { slug: string }) => ReactNode;
}

/** Classement et répertoire A–Z des studios et franchises. */
export function DirectoryIndex<T extends TaxonomyItem>({
  index,
  title,
  onRetry,
  sectionTitle,
  breadcrumb,
  singular,
  searchLabel,
  placeholder,
  empty,
  noResults,
  stats,
  renderRanked,
  renderCard,
}: DirectoryIndexProps<T>) {
  const {
    sorted,
    top,
    grouped,
    matchesSearch,
    matchCount,
    showTopSection,
    searchInput,
    setSearchInput,
    deferredSearch,
  } = index;
  const hasSearch = Boolean(deferredSearch);
  const availableLetters = new Set(
    grouped
      .filter((group) => !hasSearch || group.items.some(matchesSearch))
      .map((group) => group.letter),
  );

  return (
    <div className="pb-16">
      <Breadcrumbs
        className="page-shell"
        items={[{ name: "Accueil", path: "/" }, { name: breadcrumb }]}
      />
      <CatalogHeading title={title}>
        {sorted.length > 0 ? (
          <dl className="flex flex-wrap gap-x-5 gap-y-3 sm:gap-x-10">{stats}</dl>
        ) : null}
      </CatalogHeading>
      {onRetry && <RetryNotice message="Impossible d’actualiser la liste." onRetry={onRetry} />}
      {sorted.length === 0 ? (
        empty
      ) : (
        <>
          <IndexStickyBar
            searchInput={searchInput}
            onSearchChange={setSearchInput}
            placeholder={placeholder}
            ariaLabel={searchLabel}
            availableLetters={availableLetters}
            deferredSearch={deferredSearch}
            matchCount={matchCount}
          />
          {!hasSearch && showTopSection ? (
            <IndexTopPanel>{top.map(renderRanked)}</IndexTopPanel>
          ) : null}
          <section className="page-shell mt-8 wrap-anywhere">
            {!hasSearch ? <h2 className="h-display-lg mb-5">{sectionTitle}</h2> : null}
            {hasSearch && matchCount === 0 ? (
              <EmptyState
                icon={SearchX}
                title={noResults}
                description={`Aucun résultat pour « ${searchInput} ».`}
              />
            ) : (
              grouped.map((group) => (
                <IndexLetterSection
                  key={group.letter}
                  letter={group.letter}
                  items={group.items}
                  matchesSearch={matchesSearch}
                  hasSearch={hasSearch}
                  countLabel={singular}
                  renderCard={renderCard}
                />
              ))
            )}
          </section>
        </>
      )}
    </div>
  );
}
