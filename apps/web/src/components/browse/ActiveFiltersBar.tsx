import { X } from "lucide-react";
import { useMemo } from "react";
import { useCompaniesByIds, useFranchises, useGenres, usePlatforms, useTags } from "@/api/queries";
import type { useBrowseFilters } from "@/lib/useBrowseFilters";

type FiltersHook = ReturnType<typeof useBrowseFilters>;

interface ActiveFiltersBarProps {
  filters: FiltersHook;
}

interface ActivePill {
  key: string;
  /** "Genre", "Plateforme", … — affiché en mini-tag avant la valeur. */
  category: string;
  /** Valeur lisible : "Action", "PS5", "2015 — 2024". */
  label: string;
  /** Callback live pour supprimer l'élément depuis l'applied. */
  onRemove: () => void;
}

/** Affiche les filtres actuellement appliqués sous forme de pills cliquables.
 *  Click × → retrait LIVE de l'item correspondant (≠ drawer qui bufferise).
 *
 *  Cette barre est rendue au-dessus de la grille de résultats. Elle remplace
 *  l'ancien chip "Franchise: X" individuel et ajoute les autres catégories. */
export function ActiveFiltersBar({ filters }: ActiveFiltersBarProps) {
  const { applied } = filters;

  const { data: genres } = useGenres();
  const { data: tags } = useTags();
  const { data: platforms } = usePlatforms();
  const { data: franchises } = useFranchises();
  const { data: studios } = useCompaniesByIds(
    applied.studioIds.length > 0 ? applied.studioIds : undefined,
  );

  const pills = useMemo<ActivePill[]>(() => {
    const out: ActivePill[] = [];
    const lookup = <T extends { id: number; name: string }>(items: T[] | undefined, id: number) =>
      items?.find((x) => x.id === id)?.name ?? `#${id}`;

    for (const id of applied.genreIds) {
      out.push({
        key: `genre-${id}`,
        category: "Genre",
        label: lookup(genres, id),
        onRemove: () => filters.removeOne("genre", id),
      });
    }
    for (const id of applied.platformIds) {
      out.push({
        key: `platform-${id}`,
        category: "Plateforme",
        label: lookup(platforms, id),
        onRemove: () => filters.removeOne("platform", id),
      });
    }
    for (const id of applied.tagIds) {
      out.push({
        key: `tag-${id}`,
        category: "Tag",
        label: lookup(tags, id),
        onRemove: () => filters.removeOne("tag", id),
      });
    }
    for (const id of applied.studioIds) {
      out.push({
        key: `studio-${id}`,
        category: "Studio",
        label: lookup(studios, id),
        onRemove: () => filters.removeOne("studio", id),
      });
    }
    if (applied.franchiseId !== undefined) {
      out.push({
        key: `franchise-${applied.franchiseId}`,
        category: "Franchise",
        label: lookup(franchises, applied.franchiseId),
        onRemove: () => filters.removeOne("franchise"),
      });
    }
    if (applied.yearMin !== undefined || applied.yearMax !== undefined) {
      out.push({
        key: "year-range",
        category: "Année",
        label: `${applied.yearMin ?? "…"} — ${applied.yearMax ?? "…"}`,
        onRemove: () => filters.removeOne("year"),
      });
    }
    return out;
    // applied is the source of truth; lookups update independently.
  }, [applied, genres, platforms, tags, studios, franchises, filters]);

  if (pills.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {pills.map((p) => (
        <button
          key={p.key}
          type="button"
          onClick={p.onRemove}
          className="inline-flex items-center gap-2 rounded-pill bg-accent-muted/30 px-3 py-1.5 text-sm transition-opacity hover:opacity-80"
        >
          <span className="font-semibold text-accent-to text-xs uppercase tracking-wider">
            {p.category}
          </span>
          <span className="font-medium text-text">{p.label}</span>
          <X size={14} strokeWidth={2.5} className="text-text" aria-hidden="true" />
        </button>
      ))}
      <button
        type="button"
        onClick={filters.clearAll}
        className="font-medium text-sm text-text-muted underline-offset-2 transition-colors hover:text-text hover:underline"
      >
        Tout effacer
      </button>
    </div>
  );
}
