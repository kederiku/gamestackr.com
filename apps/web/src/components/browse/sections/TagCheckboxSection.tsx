import { Check, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useTags } from "@/api/queries";
import { cn } from "@/lib/cn";
import { FilterSection } from "../FilterSection";

interface TagCheckboxSectionProps {
  selectedIds: number[];
  onToggle: (id: number) => void;
}

/** Nombre de tags affichés initialement, et pas du bouton "Afficher plus".
 *  Pas trop court (sinon on multiplie les clicks) ni trop long (sinon
 *  l'utilité de la pagination disparaît). 10 = ~3-4 rows visibles d'un coup. */
const PAGE_SIZE = 10;

/** Filtre Tag combinant champ de recherche + checkbox-list paginée.
 *  - Search en local (instantané, useTags() charge tout).
 *  - Checkbox-list ordonnée alphabétiquement, pagination "Afficher plus".
 *  - Quand search actif, la pagination est bypassée — tous les matches
 *    s'affichent (la recherche EST le filtre, double bouton inutile). */
export function TagCheckboxSection({ selectedIds, onToggle }: TagCheckboxSectionProps) {
  const [query, setQuery] = useState("");
  const [showCount, setShowCount] = useState(PAGE_SIZE);
  const { data: tags } = useTags();

  const filtered = useMemo(() => {
    const all = (tags ?? []).slice().sort((a, b) => a.name.localeCompare(b.name));
    const q = query.trim().toLowerCase();
    if (q.length === 0) return all;
    return all.filter((t) => t.name.toLowerCase().includes(q));
  }, [tags, query]);

  const isSearching = query.trim().length > 0;
  const visibleTags = isSearching ? filtered : filtered.slice(0, showCount);
  const remaining = isSearching ? 0 : Math.max(0, filtered.length - visibleTags.length);

  if (!tags || tags.length === 0) return null;

  return (
    <FilterSection
      title="Tag"
      selectedCount={selectedIds.length}
      defaultOpen={selectedIds.length > 0}
    >
      <div className="relative mb-2">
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

      {visibleTags.length === 0 ? (
        <p className="px-3 py-2 text-text-muted text-xs">Aucun tag</p>
      ) : (
        <ul className="space-y-0.5">
          {visibleTags.map((tag) => (
            <li key={tag.id}>
              <TagCheckbox
                name={tag.name}
                checked={selectedIds.includes(tag.id)}
                onToggle={() => onToggle(tag.id)}
              />
            </li>
          ))}
        </ul>
      )}

      {remaining > 0 ? (
        <button
          type="button"
          onClick={() => setShowCount((c) => c + PAGE_SIZE)}
          className="mt-2 w-full rounded-md py-1.5 text-center font-medium text-sm text-accent-to transition-colors hover:bg-bg-chip/60"
        >
          Afficher plus ({remaining})
        </button>
      ) : null}
    </FilterSection>
  );
}

interface TagCheckboxProps {
  name: string;
  checked: boolean;
  onToggle: () => void;
}

function TagCheckbox({ name, checked, onToggle }: TagCheckboxProps) {
  return (
    <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-md py-1.5 pr-2 pl-1.5 transition-colors hover:bg-bg-chip/60">
      <input type="checkbox" checked={checked} onChange={onToggle} className="sr-only" />
      <span
        aria-hidden="true"
        className={cn(
          "flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 transition-colors",
          checked
            ? "border-transparent bg-gradient-to-br from-accent-from to-accent-to"
            : "border-text-muted/40 bg-transparent",
        )}
      >
        {checked ? <Check size={11} strokeWidth={3} className="text-white" /> : null}
      </span>
      <span className="flex-1 text-sm text-text">{name}</span>
    </label>
  );
}
