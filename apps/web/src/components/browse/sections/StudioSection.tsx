import type { Company } from "@gamestackr/api-client";
import { Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useCompaniesByIds, useCompaniesSearch } from "@/api/queries";
import { Chip } from "@/components/Chip";
import { FilterSection } from "../FilterSection";

interface StudioSectionProps {
  selectedIds: number[];
  onToggle: (id: number) => void;
}

/** Autocomplete unifiée studio/éditeur (sans distinction dev/publisher).
 *  - Recherche debouncée 300ms via `useCompaniesSearch` (>=2 chars).
 *  - Liste des chips déjà sélectionnés au-dessus du champ — click × retire.
 *  - Click sur un résultat → ajout dans la sélection (et reset du query).
 *
 *  La résolution name pour les chips déjà sélectionnés se fait via
 *  `useCompaniesByIds` (fetch par id au mount, mémoïsé par React Query).
 *  Avant que les noms soient résolus, on affiche `#42` pour ne pas casser la
 *  layout. */
export function StudioSection({ selectedIds, onToggle }: StudioSectionProps) {
  const [query, setQuery] = useState("");
  const search = useCompaniesSearch(query);
  const selected = useCompaniesByIds(selectedIds.length > 0 ? selectedIds : undefined);

  const selectedById = useMemo(() => {
    const map = new Map<number, Company>();
    for (const c of selected.data ?? []) map.set(c.id, c);
    return map;
  }, [selected.data]);

  // Suggestions = résultats du search MOINS ceux déjà sélectionnés (pour
  // éviter d'offrir un toggle confus quand le chip est déjà au-dessus).
  const suggestions = useMemo(() => {
    const all = search.data?.results ?? [];
    return all.filter((c) => !selectedIds.includes(c.id));
  }, [search.data, selectedIds]);

  return (
    <FilterSection
      title="Studio / Éditeur"
      selectedCount={selectedIds.length}
      defaultOpen={selectedIds.length > 0}
    >
      {/* Chips actifs (au-dessus du champ — pattern courant pour l'autocomplete
          multi-select). */}
      {selectedIds.length > 0 ? (
        <div className="mb-3 flex flex-wrap gap-2">
          {selectedIds.map((id) => {
            const company = selectedById.get(id);
            return (
              <Chip
                key={id}
                label={company?.name ?? `#${id}`}
                active
                onClick={() => onToggle(id)}
                trailing={<X size={12} strokeWidth={2.5} aria-hidden="true" />}
              />
            );
          })}
        </div>
      ) : null}

      {/* Champ de recherche. On évite <SearchBar> du repo (debounce interne
          fixe 500ms) — useCompaniesSearch debounce déjà à 300ms. */}
      <div className="relative">
        <Search
          size={14}
          strokeWidth={2}
          className="-translate-y-1/2 absolute top-1/2 left-3 text-text-muted"
          aria-hidden="true"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Chercher un studio ou éditeur"
          aria-label="Rechercher un studio ou éditeur"
          className="w-full rounded-pill bg-bg-chip py-2 pr-3 pl-9 text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent-to/40"
        />
      </div>

      {/* Dropdown des résultats : pas de portail, on rend juste sous le champ.
          Le drawer est en overlay donc l'overflow vertical est OK. */}
      {query.trim().length >= 2 ? (
        <div className="mt-2">
          {search.isLoading ? (
            <p className="px-3 py-2 text-text-muted text-xs">Recherche…</p>
          ) : suggestions.length === 0 ? (
            <p className="px-3 py-2 text-text-muted text-xs">Aucun résultat</p>
          ) : (
            <ul className="max-h-48 overflow-y-auto rounded-md bg-bg-elevated/60">
              {suggestions.map((company) => (
                <li key={company.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onToggle(company.id);
                      setQuery("");
                    }}
                    className="block w-full px-3 py-2 text-left text-sm text-text transition-colors hover:bg-bg-chip"
                  >
                    {company.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </FilterSection>
  );
}
