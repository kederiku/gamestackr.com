import { X } from "lucide-react";
import { useMemo } from "react";
import { api } from "@/api/queries";
import type { useBrowseFilters } from "@/lib/useBrowseFilters";

type FiltersHook = ReturnType<typeof useBrowseFilters>;

interface ActiveFiltersBarProps {
  filters: FiltersHook;
  onEmpty?: () => void;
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

/**
 * Pills des filtres actuellement appliqués — clic × retire l'item en live.
 *
 * WHY : signal visuel agrégé des filtres actifs au-dessus de la grille
 *   Browse. Retrait individuel (click pill) ou global ("Tout effacer").
 *   Live (pas de buffer comme un drawer "Appliquer").
 * STRUCTURE : pour chaque filtre actif → 1 pill `[Catégorie] Valeur ×` →
 *   `onClick` appelle `filters.removeOne(...)` → la query se re-fetch.
 * DEPS :
 *   - Props : `filters` (ReturnType de `useBrowseFilters`)
 *   - Queries résolutoires de noms : `useGenres`, `useTags`, `usePlatforms`,
 *     `useFranchises`, `useCompanies` (cache long, partagé avec la sidebar)
 */
export function ActiveFiltersBar({ filters, onEmpty }: ActiveFiltersBarProps) {
  const { applied } = filters;

  const { data: genres } = api.useGenres();
  const { data: tags } = api.useTags();
  const { data: platforms } = api.usePlatforms();
  const { data: franchises } = api.useFranchises();
  const { data: studios } = api.useCompanies();

  const pills = useMemo<ActivePill[]>(() => {
    const out: ActivePill[] = [];
    const lookup = <T extends { id: number; name: string }>(items: T[] | undefined, id: number) =>
      items?.find((x) => x.id === id)?.name ?? `#${id}`;

    if (filters.search) {
      out.push({
        key: "search",
        category: "Recherche",
        label: filters.search,
        onRemove: () => filters.setSearch(""),
      });
    }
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
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {pills.map((p) => (
        <button
          key={p.key}
          type="button"
          aria-label={`Retirer le filtre ${p.category} ${p.label}`}
          data-filter=""
          onClick={(event) => {
            if (event.detail === 0) {
              const { nextElementSibling, previousElementSibling } = event.currentTarget;
              const neighbor = nextElementSibling?.hasAttribute("data-filter")
                ? nextElementSibling
                : previousElementSibling;
              if (neighbor instanceof HTMLButtonElement) neighbor.focus();
              else onEmpty?.();
            }
            p.onRemove();
          }}
          className="pressable inline-flex min-h-11 max-w-full items-center gap-2 rounded-button bg-accent-muted px-3 text-sm hover:bg-bg-chip-active"
        >
          <span className="font-medium text-accent text-xs">{p.category}</span>
          <span className="truncate font-medium text-text">{p.label}</span>
          <X size={14} strokeWidth={2.5} className="shrink-0 text-text" aria-hidden="true" />
        </button>
      ))}
      <button
        type="button"
        onClick={(event) => {
          if (event.detail === 0) onEmpty?.();
          filters.clearAll();
        }}
        className="min-h-11 px-2 font-medium text-sm text-text-muted underline-offset-2 transition-colors hover:text-text hover:underline"
      >
        Tout effacer
      </button>
    </div>
  );
}
