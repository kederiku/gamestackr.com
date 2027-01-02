import { SearchX } from "lucide-react";
import { type ReactNode, useMemo } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { RetryNotice } from "@/components/LoadMore";
import { Skeleton } from "@/components/Skeleton";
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

const directoryLayout = "min-h-[65svh] pb-16";

/** Une ligne de cartes suffit pour les petits répertoires. Sur mobile, les
 * six grands blocs de la fiche de catégorie repoussaient le pied de page. */
export function DirectorySkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Chargement du catalogue"
      className={directoryLayout}
    >
      <div className="page-shell">
        <div className="flex h-14 items-center sm:h-15">
          <Skeleton className="h-4 w-36" />
        </div>
        <div className="flex flex-col justify-between gap-5 pt-3 pb-6 sm:flex-row sm:pt-5 sm:pb-8">
          <Skeleton className="h-10 w-48 max-w-full sm:h-12" />
          <Skeleton className="h-12 w-60 max-w-full" />
        </div>
      </div>
      <div className="border-bg-divider border-y">
        <div className="page-shell py-2.5">
          <Skeleton className="h-11 w-full rounded-button" />
        </div>
      </div>
      <div className="page-shell mt-8 mb-8">
        <Skeleton className="mb-5 h-7 w-48" />
        <Skeleton className="mb-3 h-7 w-24" />
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-16 rounded-card" />
          <Skeleton className="hidden h-16 rounded-card sm:block" />
          <Skeleton className="hidden h-16 rounded-card lg:block" />
        </div>
      </div>
    </div>
  );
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
  const ranking = useMemo(
    () => (showTopSection ? <IndexTopPanel>{top.map(renderRanked)}</IndexTopPanel> : null),
    [top, showTopSection, renderRanked],
  );
  // Un changement du champ de saisie seul ne doit pas reparcourir le répertoire.
  const { availableLetters, sections } = useMemo(() => {
    const availableLetters = new Set<string>();
    const sections = grouped.map(({ letter, items }) => {
      if (!hasSearch || items.some(matchesSearch)) availableLetters.add(letter);
      return (
        <IndexLetterSection
          key={letter}
          letter={letter}
          items={items}
          matchesSearch={matchesSearch}
          hasSearch={hasSearch}
          countLabel={singular}
          renderCard={renderCard}
        />
      );
    });
    return { availableLetters, sections };
  }, [grouped, hasSearch, matchesSearch, singular, renderCard]);

  return (
    <div className={directoryLayout}>
      <Breadcrumbs
        className="page-shell"
        items={[{ name: "Accueil", path: "/" }, { name: breadcrumb }]}
      />
      <CatalogHeading title={title}>
        {sorted.length > 0 ? (
          <dl className="flex w-full flex-wrap gap-x-5 gap-y-3 sm:w-auto sm:gap-x-10">{stats}</dl>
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
          {!hasSearch && ranking}
          <section className="page-shell mt-8 wrap-anywhere">
            {!hasSearch ? <h2 className="h-display-lg mb-5">{sectionTitle}</h2> : null}
            {hasSearch && matchCount === 0 && (
              <EmptyState
                icon={SearchX}
                title={noResults}
                description={`Aucun résultat pour « ${searchInput} ».`}
              />
            )}
            {sections}
          </section>
        </>
      )}
    </div>
  );
}
