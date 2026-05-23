import { Check, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { FilterSection } from "../FilterSection";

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

/**
 * Section générique du panneau de filtres — search + checkbox-list paginée.
 *
 * WHY : abstraction commune à Genre / Tag / Studio (multi-select dont la
 *   donnée tient dans une liste pré-chargée). Plateforme a son propre
 *   composant car groupée par constructeur (impossible à factoriser ici).
 * STRUCTURE :
 *   - `<FilterSection>` collapsible
 *   - Input de recherche local (icontains case-insensitive)
 *   - Liste triée alpha stable, paginée par batch (`pageSize`)
 *   - Quand search est actif, pagination bypassée (search EST le filtre)
 *   - Bouton "Afficher plus (N)" incrémente jusqu'à épuisement
 *   - Sous-composant `CheckboxRow` : checkbox native sr-only + faux visuel
 *     gradient (focus-visible via `peer` Tailwind)
 * DEPS : `cn`, `FilterSection` (composant parent), props pures.
 */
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
          className="w-full rounded-pill bg-bg-chip py-2 pr-3 pl-9 text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent-to/40"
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
          className="mt-2 w-full rounded-md py-1.5 text-center font-medium text-sm text-accent-to transition-colors hover:bg-bg-chip/60"
        >
          Afficher plus ({remaining})
        </button>
      ) : null}
    </FilterSection>
  );
}

interface CheckboxRowProps {
  name: string;
  checked: boolean;
  onToggle: () => void;
}

function CheckboxRow({ name, checked, onToggle }: CheckboxRowProps) {
  return (
    <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-md py-1.5 pr-2 pl-1.5 transition-colors hover:bg-bg-chip/60">
      {/* `peer` + `sr-only` : la checkbox native reste accessible clavier
       *  (Tab focus, Space toggle) mais invisible. Le faux checkbox visuel
       *  juste après expose `peer-focus-visible:` pour afficher un ring
       *  quand l'input est focus au clavier — sinon le focus serait
       *  invisible sur les éléments sr-only. */}
      <input type="checkbox" checked={checked} onChange={onToggle} className="peer sr-only" />
      <span
        aria-hidden="true"
        className={cn(
          "flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent-to/60 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-bg",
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
