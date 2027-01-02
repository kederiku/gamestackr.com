import { pluralize } from "@gamestackr/utils";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { TaxonomySearchField } from "@/components/TaxonomySearchField";
import { normalizeSearch } from "@/lib/useIndexSearch";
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
  const list = useRef<HTMLUListElement>(null);
  const focusNewPage = useRef(false);

  useLayoutEffect(() => {
    if (!focusNewPage.current) return;
    focusNewPage.current = false;
    list.current?.children
      .item(showCount - pageSize)
      ?.querySelector("input")
      ?.focus();
  }, [showCount, pageSize]);

  const search = normalizeSearch(query);
  const sorted = useMemo(
    () => (items ?? []).slice().sort((a, b) => a.name.localeCompare(b.name, "fr")),
    [items],
  );
  const filtered = useMemo(
    () => (search ? sorted.filter((it) => normalizeSearch(it.name).includes(search)) : sorted),
    [sorted, search],
  );

  const isSearching = search.length > 0;
  const visibleItems = isSearching ? filtered : filtered.slice(0, showCount);
  const remaining = isSearching ? 0 : Math.max(0, filtered.length - visibleItems.length);

  if (!items || items.length === 0) return null;

  return (
    <FilterSection
      title={title}
      selectedCount={selectedIds.length}
      defaultOpen={selectedIds.length > 0}
    >
      <TaxonomySearchField
        value={query}
        onChange={setQuery}
        placeholder={searchPlaceholder}
        ariaLabel={searchPlaceholder}
        className="mb-2 max-w-none lg:[&_input]:text-sm"
      />
      <p
        role="status"
        className={filtered.length ? "sr-only" : "px-3 py-2 text-text-muted text-sm"}
      >
        {filtered.length
          ? `${filtered.length} ${pluralize(filtered.length, "résultat")}`
          : "Aucun résultat"}
      </p>
      {visibleItems.length > 0 && (
        <ul ref={list} aria-label={title} className="space-y-0.5">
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
          onClick={(event) => {
            focusNewPage.current = event.detail === 0;
            setShowCount((c) => c + pageSize);
          }}
          className="mt-2 min-h-11 w-full rounded-md py-1.5 text-center font-medium text-sm text-accent transition-colors hover:bg-bg-chip/60"
        >
          Afficher plus ({remaining})
        </button>
      ) : null}
    </FilterSection>
  );
}
