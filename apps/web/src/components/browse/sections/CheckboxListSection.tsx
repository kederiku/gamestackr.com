import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { FilterSection } from "../FilterSection";
import { CheckboxRow } from "./CheckboxRow";

interface Item {
  id: number;
  name: string;
}

interface CheckboxListSectionProps {
  title: string;
  /** Items à filtrer/afficher. `undefined` quand le hook source est en
   *  loading — la section retourne null pour ne pas clignoter. */
  items: Item[] | undefined;
  selectedIds: number[];
  onToggle: (id: number) => void;
  searchPlaceholder?: string;
  /** Initial / increment du "Afficher plus". Default 10. */
  pageSize?: number;
}

const DEFAULT_PAGE_SIZE = 10;

export function CheckboxListSection({
  title,
  items,
  selectedIds,
  onToggle,
  searchPlaceholder = "Chercher",
  pageSize = DEFAULT_PAGE_SIZE,
}: CheckboxListSectionProps) {
  const [query, setQuery] = useState("");
  const [showCount, setShowCount] = useState(pageSize);

  const filtered = useMemo(() => {
    const all = (items ?? []).slice().sort((a, b) => a.name.localeCompare(b.name));
    const q = query.trim().toLowerCase();
    if (q.length === 0) return all;
    return all.filter((it) => it.name.toLowerCase().includes(q));
  }, [items, query]);

  const isSearching = query.trim().length > 0;
  const visibleItems = isSearching ? filtered : filtered.slice(0, showCount);
  const remaining = isSearching ? 0 : Math.max(0, filtered.length - visibleItems.length);

  if (!items || items.length === 0) return null;

  return (
    <FilterSection
      title={title}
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
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className="field-control h-11 pr-2 pl-9 lg:text-sm"
        />
      </div>

      {visibleItems.length === 0 ? (
        <p className="px-3 py-2 text-text-muted text-xs">Aucun résultat</p>
      ) : (
        <ul className="space-y-0.5">
          {visibleItems.map((item) => (
            <li key={item.id}>
              <CheckboxRow
                name={item.name}
                checked={selectedIds.includes(item.id)}
                onToggle={() => onToggle(item.id)}
              />
            </li>
          ))}
        </ul>
      )}

      {remaining > 0 ? (
        <button
          type="button"
          onClick={() => setShowCount((c) => c + pageSize)}
          className="mt-2 min-h-11 w-full rounded-md py-1.5 text-center font-medium text-sm text-accent transition-colors hover:bg-bg-chip/60"
        >
          Afficher plus ({remaining})
        </button>
      ) : null}
    </FilterSection>
  );
}
