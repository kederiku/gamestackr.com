import type { components } from "@gamestackr/api-types";
import { ArrowDownAZ, Clock, Search, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { PlaylistAccordion } from "@/components/PlaylistAccordion";
import { cn } from "@/lib/cn";

type Playlist = components["schemas"]["Playlist"];

type SortKey = "recent" | "alpha" | "duration";

interface CreatorPlaylistsSectionProps {
  playlists: readonly Playlist[];
  /** Liste des jeux uniques couverts par le creator, déduite par le parent
   *  (cf. creators.$slug.tsx). Sert d'index local pour l'autocomplete. */
  uniqueGames: ReadonlyArray<{ id: number; name: string; slug: string }>;
}

/** Nombre max de suggestions affichées dans l'autocomplete. 5 = sweet
 *  spot : assez pour balayer les meilleurs matchs, jamais une avalanche. */
const AUTOCOMPLETE_LIMIT = 5;

/** Section "Playlists" enrichie de la fiche créateur :
 *  - Tri (Récents par défaut, A→Z, Durée descendante)
 *  - Filtre par jeu : input de recherche avec autocomplete sur la liste
 *    locale des jeux couverts par le créateur (5 résultats max,
 *    keyboard-friendly). Banner explicite quand un filtre est actif.
 *  - Compteur visible "N playlists" qui s'adapte au filtre actif.
 *
 *  Les `PlaylistAccordion` restent dans leur variante "game" (visuel cover
 *  + nom du jeu — l'avatar du creator est inutile sur sa propre fiche). */
export function CreatorPlaylistsSection({
  playlists,
  uniqueGames,
}: CreatorPlaylistsSectionProps) {
  const [sort, setSort] = useState<SortKey>("recent");
  const [gameFilter, setGameFilter] = useState<number | null>(null);

  const activeGame = useMemo(
    () => (gameFilter !== null ? uniqueGames.find((g) => g.id === gameFilter) : null),
    [gameFilter, uniqueGames],
  );

  const filteredSorted = useMemo(() => {
    let result = [...playlists];
    if (gameFilter !== null) {
      result = result.filter((p) => p.game?.id === gameFilter);
    }
    if (sort === "alpha") {
      // A→Z par nom du jeu (le nom de playlist est souvent une numérotation
      // type "FF VII #03" — peu pertinent à trier alphabétiquement). Tie-
      // breaker sur le nom de playlist pour stabilité entre playlists du
      // même jeu.
      result.sort((a, b) => {
        const ga = a.game?.name ?? "";
        const gb = b.game?.name ?? "";
        const byGame = ga.localeCompare(gb, "fr");
        return byGame !== 0 ? byGame : a.name.localeCompare(b.name, "fr");
      });
    } else if (sort === "duration") {
      // Tri par durée totale décroissante (plus longues d'abord).
      result.sort((a, b) => {
        const aDur = a.videos.reduce((s, v) => s + v.duration_seconds, 0);
        const bDur = b.videos.reduce((s, v) => s + v.duration_seconds, 0);
        return bDur - aDur;
      });
    } else {
      // "recent" : créées le plus récemment d'abord. created_at peut être
      // null/missing sur certaines fixtures de test.
      result.sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
    }
    return result;
  }, [playlists, gameFilter, sort]);

  return (
    <section>
      <header className="mb-4">
        <h2 className="font-semibold text-text text-2xl tracking-tight">
          Playlists{" "}
          <span className="ml-1 font-normal text-text-dim text-base tabular-nums">
            ({filteredSorted.length})
          </span>
        </h2>
      </header>

      {/* Toolbar : sort + search autocomplete (empilés mobile, alignés
       *  desktop). */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Sort buttons — pattern toggle 3 options. */}
        <div className="flex items-center gap-1 self-start rounded-pill bg-bg-chip p-0.5">
          <SortButton current={sort} value="recent" onChange={setSort} icon={Clock}>
            Récents
          </SortButton>
          <SortButton current={sort} value="alpha" onChange={setSort} icon={ArrowDownAZ}>
            A → Z
          </SortButton>
          <SortButton current={sort} value="duration" onChange={setSort} icon={Clock}>
            Durée
          </SortButton>
        </div>

        {/* Filtre par jeu : input + autocomplete local. Affiché dès qu'il
         *  y a au moins 2 jeux uniques (sinon le filtre n'a pas de sens). */}
        {uniqueGames.length > 1 ? (
          <GameFilterAutocomplete
            games={uniqueGames}
            value={gameFilter}
            onChange={setGameFilter}
          />
        ) : null}
      </div>

      {/* Banner "Filtré actif" — toujours rendu quand un filtre est actif,
       *  indépendamment du mode de filtre choisi. Donne un retour clair. */}
      {activeGame ? (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-button border border-accent-to/30 bg-accent-to/5 px-3 py-2">
          <p className="min-w-0 text-sm text-text">
            <span className="text-text-dim">Filtré :</span>{" "}
            <span className="font-medium">{activeGame.name}</span>{" "}
            <span className="text-text-dim tabular-nums">
              · {filteredSorted.length} playlist{filteredSorted.length > 1 ? "s" : ""}
            </span>
          </p>
          <button
            type="button"
            onClick={() => setGameFilter(null)}
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-pill px-2 font-medium text-text-muted text-xs transition-colors hover:bg-bg-chip-active hover:text-text"
            aria-label="Retirer le filtre"
          >
            <X size={12} strokeWidth={2.5} aria-hidden="true" />
            Tout afficher
          </button>
        </div>
      ) : null}

      {filteredSorted.length === 0 ? (
        <p className="text-sm text-text-muted">
          Aucune playlist ne correspond aux filtres.
        </p>
      ) : (
        <div className="space-y-3">
          {filteredSorted.map((playlist) => (
            <PlaylistAccordion key={playlist.id} playlist={playlist} variant="game" />
          ))}
        </div>
      )}
    </section>
  );
}

interface GameFilterAutocompleteProps {
  games: ReadonlyArray<{ id: number; name: string; slug: string }>;
  value: number | null;
  onChange: (id: number | null) => void;
}

/** Input de filtre avec autocomplete local. Pattern identique à
 *  `GlobalSearch` (clavier ↑↓ Enter Escape, listbox a11y) mais sans
 *  debounce ni fetch — l'index est en mémoire (la liste des jeux du
 *  créateur, max ~50 entrées). */
function GameFilterAutocomplete({ games, value, onChange }: GameFilterAutocompleteProps) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  // Filtre par préfixe insensible à la casse + diacritiques. `localeCompare`
  // pour le tri stable alpha. Limité à AUTOCOMPLETE_LIMIT.
  const suggestions = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return [];
    const normalized = trimmed.normalize("NFD").replace(/\p{Diacritic}/gu, "");
    return games
      .filter((g) => {
        const name = g.name.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
        return name.includes(normalized);
      })
      .slice(0, AUTOCOMPLETE_LIMIT);
  }, [games, query]);

  const showDropdown = focused && suggestions.length > 0;

  useEffect(() => {
    setHighlightedIdx(-1);
  }, [suggestions.length]);

  useEffect(() => {
    if (!focused) return;
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [focused]);

  const selectGame = (id: number) => {
    onChange(id);
    setQuery("");
    setFocused(false);
    inputRef.current?.blur();
  };

  const handleKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setFocused(false);
      inputRef.current?.blur();
      return;
    }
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
    <div ref={containerRef} className="relative w-full sm:w-72">
      <div
        className={cn(
          "flex h-9 items-center rounded-pill bg-bg-chip px-3 transition-colors",
          focused && "ring-2 ring-accent-to/30",
        )}
      >
        <Search size={14} strokeWidth={2} aria-hidden="true" className="text-text-muted" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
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
          className="ml-2 flex-1 bg-transparent text-sm text-text outline-none placeholder:text-text-dim"
        />
        {query.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            className="ml-1 p-1 text-text-muted hover:text-text"
            aria-label="Effacer la recherche"
          >
            <X size={12} strokeWidth={2.5} />
          </button>
        ) : null}
      </div>

      {showDropdown ? (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Jeux du créateur"
          className="absolute top-full right-0 left-0 z-50 mt-2 overflow-hidden rounded-xl border border-bg-divider bg-bg-elevated shadow-popover"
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
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectGame(g.id);
                }}
                onMouseEnter={() => setHighlightedIdx(i)}
                className={cn(
                  "flex w-full items-center px-3 py-2 text-left transition-colors",
                  isHighlighted && "bg-bg-chip",
                )}
              >
                <span className="truncate text-sm text-text">{g.name}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Empty state : query non vide mais aucun match. Évite le silence
       *  visuel "j'ai tapé pour rien". */}
      {focused && query.trim().length > 0 && suggestions.length === 0 ? (
        <div className="absolute top-full right-0 left-0 z-50 mt-2 overflow-hidden rounded-xl border border-bg-divider bg-bg-elevated p-3 shadow-popover">
          <p className="text-center text-sm text-text-muted">
            Aucun jeu correspondant.
          </p>
        </div>
      ) : null}
    </div>
  );
}

interface SortButtonProps {
  current: SortKey;
  value: SortKey;
  onChange: (v: SortKey) => void;
  icon: typeof Clock;
  children: React.ReactNode;
}

function SortButton({ current, value, onChange, icon: Icon, children }: SortButtonProps) {
  const active = current === value;
  return (
    <button
      type="button"
      onClick={() => onChange(value)}
      aria-pressed={active}
      className={cn(
        "inline-flex h-7 items-center gap-1 rounded-pill px-2.5 font-medium text-xs transition-colors",
        active ? "bg-bg-elevated text-text shadow-sm" : "text-text-muted hover:text-text",
      )}
    >
      <Icon size={12} strokeWidth={2} aria-hidden="true" />
      {children}
    </button>
  );
}
