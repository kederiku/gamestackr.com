import type { Genre, Tag } from "@gamestackr/api-client";
import { pluralize } from "@gamestackr/utils";
import { memo, useMemo } from "react";
import { Chip } from "@/components/Chip";
import { FilterableIndex, type IndexPageProps } from "@/components/taxonomy/FilterableIndex";
import { GenreLink } from "@/components/taxonomy/GenreLink";
import { useIndexSearch } from "@/lib/useIndexSearch";

interface TaxonomyIndexPageProps extends IndexPageProps<Genre | Tag> {
  taxonomyKind: "genres" | "tags";
}

const itemName = (item: Genre | Tag) => item.name;

export function TaxonomyIndexPage({ taxonomyKind, items, ...state }: TaxonomyIndexPageProps) {
  const sorted = useMemo(
    () => items?.slice().sort((a, b) => a.name.localeCompare(b.name, "fr")),
    [items],
  );
  const search = useIndexSearch(sorted, itemName);

  return (
    <FilterableIndex kind={taxonomyKind} search={search} {...state}>
      <IndexLinks taxonomyKind={taxonomyKind} results={search.results} />
    </FilterableIndex>
  );
}

const IndexLinks = memo(function IndexLinks({
  taxonomyKind,
  results,
}: {
  taxonomyKind: TaxonomyIndexPageProps["taxonomyKind"];
  results: ((Genre | Tag) & { slug: string })[];
}) {
  return taxonomyKind === "genres" ? (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
      {results.map((genre) => (
        <li key={genre.id}>
          <GenreLink genre={genre} />
        </li>
      ))}
    </ul>
  ) : (
    <ul className="flex flex-wrap gap-2 sm:gap-3">
      {results.map((tag) => (
        <li key={tag.id} className="min-w-0">
          <Chip
            to={`/tags/${tag.slug}`}
            label={tag.name}
            className="min-h-11 max-w-full gap-2 wrap-anywhere whitespace-normal hover:text-accent sm:gap-3 sm:px-4 sm:text-base"
            trailing={
              tag.games_count != null && (
                <span className="text-text-dim text-xs tabular-nums sm:text-sm">
                  {tag.games_count}
                  <span className="sr-only"> {pluralize(tag.games_count, "jeu", "jeux")}</span>
                </span>
              )
            }
          />
        </li>
      ))}
    </ul>
  );
});
