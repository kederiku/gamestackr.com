/**
 * Logique PURE et partagée du filtrage browse (web + mobile).
 *
 * Les deux apps ont un `useBrowseFilters` dont la glue diffère (web = URL via
 * react-router, mobile = state local + hydratation depuis les params Expo
 * Router), mais le cœur est identique : type d'ordering + validation, état des
 * filtres, toggles immuables, transformation `applied → InfiniteFilters`,
 * détection de filtres actifs. Mutualisé ici pour ne pas dupliquer
 * l'algorithme — les hooks ne gardent que la couche plateforme.
 */

/** Options de tri exposées par le SortMenu (parité backend ordering_fields). */
export type Ordering =
  | "-created_at"
  | "name"
  | "-name"
  | "-first_release_year"
  | "first_release_year";

export const DEFAULT_ORDERING: Ordering = "-created_at";

export const VALID_ORDERINGS: ReadonlySet<Ordering> = new Set<Ordering>([
  "-created_at",
  "name",
  "-name",
  "-first_release_year",
  "first_release_year",
]);

/** Parse + valide une valeur d'ordering brute (fallback sur le défaut). */
export function parseOrdering(raw: string | null | undefined): Ordering {
  return raw && VALID_ORDERINGS.has(raw as Ordering) ? (raw as Ordering) : DEFAULT_ORDERING;
}

/** Snapshot des filtres structurés appliqués. `search` est géré à part (input
 *  transient, non inclus ici). */
export interface BrowseFilterState {
  ordering: Ordering;
  genreIds: number[];
  tagIds: number[];
  platformIds: number[];
  studioIds: number[];
  franchiseId: number | undefined;
  yearMin: number | undefined;
  yearMax: number | undefined;
}

/** Discriminant pour retirer un seul filtre (ActiveFiltersBar). */
export type RemovableKind = "genre" | "tag" | "platform" | "studio" | "franchise" | "year";

/** Forme prête pour `useGamesInfinite` (mappe studio→companies). */
export interface BrowseInfiniteFilters {
  search: string | undefined;
  ordering: Ordering;
  genres: number[] | undefined;
  tags: number[] | undefined;
  platforms: number[] | undefined;
  companies: number[] | undefined;
  franchise: number | undefined;
  year_min: number | undefined;
  year_max: number | undefined;
}

export function emptyBrowseFilterState(): BrowseFilterState {
  return {
    ordering: DEFAULT_ORDERING,
    genreIds: [],
    tagIds: [],
    platformIds: [],
    studioIds: [],
    franchiseId: undefined,
    yearMin: undefined,
    yearMax: undefined,
  };
}

/** Parse un entier 32 bits depuis une chaîne (URL param / query param). */
export function parseFilterInt(raw: string | null | undefined): number | undefined {
  if (raw == null || raw === "") return undefined;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : undefined;
}

/** Ajoute/retire un id d'une liste de manière immuable. */
export function toggleId(list: number[], id: number): number[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

/** Retire un élément d'un BrowseFilterState (removeOne / cleanups). */
export function removeFromBrowseState(
  state: BrowseFilterState,
  kind: RemovableKind,
  id: number | undefined,
): BrowseFilterState {
  switch (kind) {
    case "genre":
      return id !== undefined
        ? { ...state, genreIds: state.genreIds.filter((x) => x !== id) }
        : state;
    case "tag":
      return id !== undefined ? { ...state, tagIds: state.tagIds.filter((x) => x !== id) } : state;
    case "platform":
      return id !== undefined
        ? { ...state, platformIds: state.platformIds.filter((x) => x !== id) }
        : state;
    case "studio":
      return id !== undefined
        ? { ...state, studioIds: state.studioIds.filter((x) => x !== id) }
        : state;
    case "franchise":
      return { ...state, franchiseId: undefined };
    case "year":
      return { ...state, yearMin: undefined, yearMax: undefined };
    default:
      return state;
  }
}

/** Transforme l'état appliqué + le terme de recherche en filtres pour
 *  `useGamesInfinite` (listes vides → undefined pour éviter `?genre=`). */
export function appliedToInfiniteFilters(
  applied: BrowseFilterState,
  search: string | undefined,
): BrowseInfiniteFilters {
  return {
    search: search && search.length > 0 ? search : undefined,
    ordering: applied.ordering,
    genres: applied.genreIds.length > 0 ? applied.genreIds : undefined,
    tags: applied.tagIds.length > 0 ? applied.tagIds : undefined,
    platforms: applied.platformIds.length > 0 ? applied.platformIds : undefined,
    companies: applied.studioIds.length > 0 ? applied.studioIds : undefined,
    franchise: applied.franchiseId,
    year_min: applied.yearMin,
    year_max: applied.yearMax,
  };
}

/** Y a-t-il au moins un filtre/recherche actif ? */
export function computeHasActiveFilters(applied: BrowseFilterState, search: string): boolean {
  return (
    search.length > 0 ||
    applied.genreIds.length > 0 ||
    applied.tagIds.length > 0 ||
    applied.platformIds.length > 0 ||
    applied.studioIds.length > 0 ||
    applied.franchiseId !== undefined ||
    applied.yearMin !== undefined ||
    applied.yearMax !== undefined
  );
}
