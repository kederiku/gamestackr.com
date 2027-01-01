import { Search, X } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { useDismissable } from "@/lib/useDismissable";

/** Nombre max de suggestions affichées dans l'autocomplete. 5 = sweet spot :
 *  assez pour balayer les meilleurs matchs, jamais une avalanche. */
const AUTOCOMPLETE_LIMIT = 5;

interface GameFilterAutocompleteProps {
  games: ReadonlyArray<{ id: number; name: string; slug: string }>;
  value: number | null;
  onChange: (id: number | null) => void;
}

/**
 * Input de filtre avec autocomplete local. Pattern identique à `GlobalSearch`
 * (clavier ↑↓ Enter Escape, listbox a11y) mais sans debounce ni fetch —
 * l'index (games) est servi en mémoire par la route via
 * /v1/creators/<slug>/games/. Extrait de CreatorPlaylistsSection.
 */
export function GameFilterAutocomplete({ games, value, onChange }: GameFilterAutocompleteProps) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  // Filtre par sous-chaîne insensible casse + diacritiques. Limité à
  // AUTOCOMPLETE_LIMIT.
  const suggestions = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return [];
    const normalized = trimmed.normalize("NFD").replace(/\p{Diacritic}/gu, "");
    return games
      .filter((g) => {
        const name = g.name
          .toLowerCase()
          .normalize("NFD")
          .replace(/\p{Diacritic}/gu, "");
        return name.includes(normalized);
      })
      .slice(0, AUTOCOMPLETE_LIMIT);
  }, [games, query]);

  const showDropdown = focused && suggestions.length > 0;

  // Réinitialise le highlight quand la liste de suggestions change (l'identité
  // de `suggestions` bouge dès que `query`/`games` change). Sans ça,
  // highlightedIdx peut pointer un index qui a disparu après que la liste
  // rétrécit → aria-activedescendant fantôme + Enter sélectionne le mauvais
  // jeu. Pattern React "ajuster un state pendant le render" (comparer prev) —
  // identique à GlobalSearch — plutôt qu'un effet (évite un render en plus).
  const [prevSuggestions, setPrevSuggestions] = useState(suggestions);
  if (suggestions !== prevSuggestions) {
    setPrevSuggestions(suggestions);
    setHighlightedIdx(-1);
  }

  useDismissable(containerRef, focused, () => setFocused(false), { closeOnFocusOutside: true });

  const selectGame = (id: number) => {
    onChange(id);
    setQuery("");
    inputRef.current?.focus();
  };

  const handleKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setFocused(false);
      setHighlightedIdx(-1);
      return;
    }
    if (!showDropdown && (e.key === "ArrowDown" || e.key === "ArrowUp")) setFocused(true);
    if (!showDropdown && e.key === "Enter") return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIdx((i) => Math.min(i + 1, suggestions.length - 1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIdx((i) => Math.max(i - 1, -1));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      const target =
        highlightedIdx >= 0 && highlightedIdx < suggestions.length
          ? suggestions[highlightedIdx]
          : suggestions[0]; // Aucune sélection clavier → 1er match.
      if (target) selectGame(target.id);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full md:w-80">
      <div className="relative flex min-h-12 items-center rounded-button border border-text-faint bg-bg-elevated px-3">
        <Search size={14} strokeWidth={2} aria-hidden="true" className="text-text-muted" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => {
            setFocused(true);
            setQuery(e.target.value);
          }}
          onFocus={() => setFocused(true)}
          onKeyDown={handleKey}
          placeholder={value !== null ? "Changer de jeu..." : "Filtrer par jeu..."}
          aria-label="Filtrer les playlists par jeu"
          aria-autocomplete="list"
          aria-controls={showDropdown ? listboxId : undefined}
          aria-activedescendant={
            showDropdown && highlightedIdx >= 0
              ? `${listboxId}-option-${highlightedIdx}`
              : undefined
          }
          className="ml-2 h-10 min-w-0 flex-1 bg-transparent text-base text-text placeholder:text-text-dim [&::-webkit-search-cancel-button]:hidden"
        />
        {query.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            className="-mr-3 grid size-11 shrink-0 place-items-center text-text-muted hover:text-text"
            aria-label="Effacer la recherche"
          >
            <X size={16} strokeWidth={2.5} />
          </button>
        ) : null}
      </div>

      {showDropdown ? (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Jeux du créateur"
          className="popover-in absolute top-full right-0 left-0 z-50 mt-2 overflow-hidden rounded-xl border border-bg-divider bg-bg-elevated shadow-popover"
        >
          {suggestions.map((g, i) => {
            const isHighlighted = i === highlightedIdx;
            return (
              <button
                key={g.id}
                type="button"
                role="option"
                aria-selected={isHighlighted}
                id={`${listboxId}-option-${i}`}
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => selectGame(g.id)}
                onMouseEnter={() => setHighlightedIdx(i)}
                className={cn(
                  "flex min-h-11 w-full items-center px-3 py-2 text-left transition-colors",
                  isHighlighted && "bg-bg-chip",
                )}
              >
                <span className="truncate text-sm text-text">{g.name}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      {focused && query.trim().length > 0 && suggestions.length === 0 ? (
        <div className="popover-in absolute top-full right-0 left-0 z-50 mt-2 overflow-hidden rounded-xl border border-bg-divider bg-bg-elevated p-3 shadow-popover">
          <p role="status" className="text-center text-sm text-text-muted">
            Aucun jeu correspondant.
          </p>
        </div>
      ) : null}
    </div>
  );
}
