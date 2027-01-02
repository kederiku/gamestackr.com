import { pluralize } from "@gamestackr/utils";
import { PackageX, SearchX } from "lucide-react";
import type { ReactNode } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { EmptyState } from "@/components/EmptyState";
import { RetryNotice } from "@/components/LoadMore";
import { TaxonomySearchField } from "@/components/TaxonomySearchField";
import { CatalogSkeleton } from "@/components/taxonomy/CatalogSkeleton";
import { KIND_INDEX_LABELS } from "@/lib/taxonomyHub";
import type { useIndexSearch } from "@/lib/useIndexSearch";
import { CatalogHeading } from "./CatalogHeading";
import { IndexLoadError } from "./IndexLoadError";

const labels = {
  genres: {
    singular: "genre",
    search: "Rechercher un genre",
    placeholder: "Rechercher un genre…",
    empty: "Aucun genre",
    noResults: "Aucun genre trouvé",
  },
  tags: {
    singular: "tag",
    search: "Rechercher un tag",
    placeholder: "Rechercher un tag…",
    empty: "Aucun tag",
    noResults: "Aucun tag trouvé",
  },
  platforms: {
    singular: "plateforme",
    search: "Rechercher une plateforme ou un constructeur",
    placeholder: "Plateforme ou constructeur…",
    empty: "Aucune plateforme",
    noResults: "Aucune plateforme trouvée",
  },
  "age-ratings": {
    singular: "classification",
    search: "Rechercher une classification ou un organisme",
    placeholder: "Classification ou organisme…",
    empty: "Aucune classification",
    noResults: "Aucune classification trouvée",
  },
};

interface FilterableIndexProps {
  kind: keyof typeof labels;
  search: ReturnType<typeof useIndexSearch>;
  group?: { count: number; singular: string };
  children: ReactNode;
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
}

export type IndexPageProps<T> = Pick<FilterableIndexProps, "isLoading" | "isError" | "onRetry"> & {
  items: T[] | undefined;
};

export function FilterableIndex({
  kind,
  search,
  group,
  children,
  isLoading,
  isError,
  onRetry,
}: FilterableIndexProps) {
  if (isLoading) return <CatalogSkeleton compact={kind === "tags" || kind === "genres"} />;
  if (isError && search.total === 0) return <IndexLoadError kind={kind} onRetry={onRetry} />;

  const title = KIND_INDEX_LABELS[kind];
  const label = labels[kind];
  const count = search.results.length;
  return (
    <div className="pb-12">
      <Breadcrumbs
        className="page-shell"
        items={[{ name: "Accueil", path: "/" }, { name: title }]}
      />
      <CatalogHeading
        title={title}
        metadata={
          <span role="status" aria-busy={search.isPending}>
            {count} {pluralize(count, label.singular)}
            {group &&
              group.count > 0 &&
              ` · ${group.count} ${pluralize(group.count, group.singular)}`}
          </span>
        }
      >
        {search.total > 0 && (
          <TaxonomySearchField
            value={search.query}
            onChange={search.setQuery}
            ariaLabel={label.search}
            placeholder={label.placeholder}
            className="max-w-none md:max-w-sm"
          />
        )}
      </CatalogHeading>
      <section className="page-shell">
        {isError && onRetry && (
          <RetryNotice message="Impossible d’actualiser la liste." onRetry={onRetry} />
        )}
        {search.total === 0 ? (
          <EmptyState
            icon={PackageX}
            title={label.empty}
            description={`Pas encore de ${label.singular} dans le catalogue.`}
          />
        ) : count === 0 ? (
          <EmptyState
            icon={SearchX}
            title={label.noResults}
            description="Essaie un autre terme ou efface ta recherche."
          />
        ) : (
          children
        )}
      </section>
    </div>
  );
}
