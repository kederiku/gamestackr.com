import type { Tag } from "@gamestackr/api-client";
import { Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useTags } from "@/api/queries";
import { Chip } from "@/components/Chip";
import { FilterSection } from "../FilterSection";

interface TagAutocompleteSectionProps {
  selectedIds: number[];
  onToggle: (id: number) => void;
}

/** Autocomplete tag — pattern visuel identique à StudioSection mais filtrage
 *  LOCAL : `useTags()` charge déjà l'intégralité de la taxonomie (volume
 *  raisonnable, mis en cache long), donc pas besoin d'un endpoint de search
 *  serveur. Pas de debounce non plus — la recherche est instantanée.
 *
 *  Choix vs grille de chips : avec un volume croissant (déjà 30+ tags), une
 *  grille devient ingérable. L'autocomplete laisse l'utilisateur taper le tag
 *  qu'il cherche directement. */
export function TagAutocompleteSection({ selectedIds, onToggle }: TagAutocompleteSectionProps) {
  const [query, setQuery] = useState("");
  const { data: tags } = useTags();

  const tagsById = useMemo(() => {
    const map = new Map<number, Tag>();
    for (const t of tags ?? []) map.set(t.id, t);
    return map;
  }, [tags]);

  // Filtre local : startsWith ou contains case-insensitive sur le name.
  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length === 0) return [];
    return (tags ?? [])
      .filter((t) => !selectedIds.includes(t.id) && t.name.toLowerCase().includes(q))
      .slice(0, 50);
  }, [tags, query, selectedIds]);

  return (
    <FilterSection
      title="Tag"
      selectedCount={selectedIds.length}
      defaultOpen={selectedIds.length > 0}
    >
      {selectedIds.length > 0 ? (
        <div className="mb-3 flex flex-wrap gap-2">
          {selectedIds.map((id) => {
            const tag = tagsById.get(id);
            return (
              <Chip
                key={id}
                label={tag?.name ?? `#${id}`}
                active
                onClick={() => onToggle(id)}
                trailing={<X size={12} strokeWidth={2.5} aria-hidden="true" />}
              />
            );
          })}
        </div>
      ) : null}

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
          placeholder="Chercher un tag"
          aria-label="Rechercher un tag"
          className="w-full rounded-pill bg-bg-chip py-2 pr-3 pl-9 text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent-to/40"
        />
      </div>

      {query.trim().length > 0 ? (
        <div className="mt-2">
          {suggestions.length === 0 ? (
            <p className="px-3 py-2 text-text-muted text-xs">Aucun tag</p>
          ) : (
            <ul className="max-h-48 overflow-y-auto rounded-md bg-bg-elevated/60">
              {suggestions.map((tag) => (
                <li key={tag.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onToggle(tag.id);
                      setQuery("");
                    }}
                    className="block w-full px-3 py-2 text-left text-sm text-text transition-colors hover:bg-bg-chip"
                  >
                    {tag.name}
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
