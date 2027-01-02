import { type Game, hasSlug } from "@gamestackr/api-client";
import { pluralize } from "@gamestackr/utils";
import { useQuery } from "@tanstack/react-query";
import { useRef } from "react";
import { apiFetch } from "@/api/client";
import type { BrowseViewMode } from "@/components/browse/ViewModeToggle";
import { type GamesSort, GamesToolbar, sortToOrdering } from "@/components/taxonomy/GamesToolbar";
import { TaxonomyGames, type TaxonomyGamesQuery } from "@/components/taxonomy/TaxonomyGames";
import { useGamesFilters } from "@/components/taxonomy/useGamesFilters";
import { franchiseHub } from "@/lib/franchiseHub";
import { normalizeSearch } from "@/lib/useIndexSearch";

type Category = NonNullable<Game["category"]>;
const categories = [
  { value: "MAIN_GAME", label: "Jeux principaux" },
  { value: "DLC", label: "DLC" },
  { value: "EXPANSION", label: "Extensions" },
  { value: "REMAKE", label: "Remakes" },
  { value: "COLLECTION", label: "Collections" },
] as const satisfies readonly { value: Category; label: string }[];

interface SectionProps {
  id: number;
  total: number;
  query: TaxonomyGamesQuery;
}

interface Selection {
  sort: GamesSort;
  search: string;
  category?: Category;
}

function selectGames(games: (Game & { slug: string })[], { sort, category, search }: Selection) {
  const term = normalizeSearch(search);
  return games
    .filter(
      (game) =>
        (!category || game.category === category) &&
        (!term || normalizeSearch(game.name).includes(term)),
    )
    .sort((a, b) => {
      if (sort === "alpha") return a.name.localeCompare(b.name, "fr", { numeric: true });
      const first = a.first_release_year;
      const second = b.first_release_year;
      if (first == null || second == null) return Number(first == null) - Number(second == null);
      return (
        (sort === "oldest" ? first - second : second - first) ||
        Number(b.category === "MAIN_GAME") - Number(a.category === "MAIN_GAME")
      );
    });
}

const emptyDescription = "Pas encore de jeu rattaché à cette franchise.";

/** Une série paginée se filtre sur le serveur, y compris les épisodes hors de la première page. */
function FilteredPages({
  id,
  selection,
  viewMode,
  total,
  onClearFilters,
}: Omit<SectionProps, "query"> & {
  selection: Selection;
  viewMode: BrowseViewMode;
  onClearFilters?: () => void;
}) {
  const query = useQuery(
    franchiseHub.games(apiFetch, id, {
      ordering: sortToOrdering(selection.sort),
      search: selection.search,
      category: selection.category,
    }),
  );
  return (
    <TaxonomyGames
      query={query}
      total={onClearFilters ? undefined : total}
      viewMode={viewMode}
      emptyDescription={emptyDescription}
      onClearFilters={onClearFilters}
    />
  );
}

export function FranchiseGamesSection({ id, total, query }: SectionProps) {
  const games = query.data?.results.filter(hasSlug) ?? [];
  const paginated = Boolean(query.data?.next);
  const single = !paginated && (query.data ? games.length : total) <= 1;
  const { params, sort, search, input, setInput, update } = useGamesFilters(single, "oldest");
  const inputRef = useRef<HTMLInputElement>(null);
  const viewMode = total === 1 || params.get("view") === "list" ? "list" : "grid";
  const options = categories
    .map((item) => ({
      ...item,
      count: paginated ? undefined : games.filter((game) => game.category === item.value).length,
    }))
    .filter((item) => item.count !== 0);
  const category =
    options.length > 1
      ? options.find((item) => item.value === params.get("category"))?.value
      : undefined;
  const selection = { sort, search, category };
  const filtered = Boolean(search || category);
  const remote = paginated && (filtered || sort !== "oldest");
  const results = paginated || single ? games : selectGames(games, selection);
  const clearFilters = () => {
    setInput("");
    update({ category: null, search: null });
    inputRef.current?.focus();
  };
  const heading = (
    <h2 className={total === 1 ? "sr-only" : "h-display-lg"}>
      {total === 1 ? (
        "Jeu de la franchise"
      ) : (
        <>
          Jeux<span className="max-[380px]:sr-only"> de la franchise</span>
        </>
      )}
      {total > 1 && (
        <span className="ml-2 whitespace-nowrap font-sans text-meta font-normal tabular-nums normal-case">
          {" "}
          {filtered
            ? !paginated &&
              results.length > 0 && (
                <span role="status">
                  {results.length} {pluralize(results.length, "résultat")}
                </span>
              )
            : `(${total})`}
        </span>
      )}
    </h2>
  );
  return (
    <section className="space-y-4">
      {single ? (
        heading
      ) : (
        <GamesToolbar
          searchLabel="Rechercher dans les jeux de la franchise"
          inputRef={inputRef}
          viewMode={viewMode}
          onViewModeChange={(value) => update({ view: value === "list" ? value : null })}
          sort={sort}
          onSortChange={(value) => update({ sort: value === "oldest" ? null : value })}
          search={input}
          onSearchChange={setInput}
          filter={{
            label: "Filtrer par type",
            all: "Tous",
            allMobile: "Tous les types",
            options,
            value: category ?? null,
            onChange: (value) => update({ category: value }),
          }}
        >
          {heading}
        </GamesToolbar>
      )}
      {remote ? (
        <FilteredPages
          id={id}
          selection={selection}
          total={total}
          viewMode={viewMode}
          onClearFilters={filtered ? clearFilters : undefined}
        />
      ) : (
        <TaxonomyGames
          query={query}
          visibleGames={paginated || single ? undefined : results}
          total={total}
          viewMode={viewMode}
          emptyDescription={emptyDescription}
          onClearFilters={filtered ? clearFilters : undefined}
        />
      )}
    </section>
  );
}
