import type { components } from "@gamestackr/api-types";
import { motion } from "framer-motion";
import {
  ArrowDownAZ,
  type LucideIcon,
  Hourglass,
  Loader2,
  Search,
  SearchX,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { PlaylistAccordion } from "@/components/PlaylistAccordion";
import { cn } from "@/lib/cn";

type Playlist = components["schemas"]["Playlist"];

export type SortKey = "recent" | "alpha" | "duration";

/** Nombre max de suggestions affichées dans l'autocomplete. 5 = sweet
 *  spot : assez pour balayer les meilleurs matchs, jamais une avalanche. */
const AUTOCOMPLETE_LIMIT = 5;

interface CreatorPlaylistsSectionProps {
  /** Playlists déjà triées/filtrées côté serveur. */
  playlists: readonly Playlist[];
  /** Liste complète des jeux couverts par le créateur (servie par
   *  /v1/creators/<slug>/games/, indépendamment de la pagination des
   *  playlists). Sert d'index pour l'autocomplete de filtrage. */
  uniqueGames: ReadonlyArray<{ id: number; name: string; slug: string }>;
  /** Cardinal total servi par l'API pour la query courante (tient compte
   *  du filtre serveur actif). */
  totalCount: number;
  /** État de sort/filtre contrôlés depuis la route — qui pilote la query. */
  sort: SortKey;
  onSortChange: (sort: SortKey) => void;
  gameFilter: number | null;
  onGameFilterChange: (gameId: number | null) => void;
  /** Pagination infinie. Le sentinel en bas de liste appelle onLoadMore
   *  quand visible (IntersectionObserver). */
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
}

/**
 * Section "Playlists" de la fiche créateur — sort + filtre + scroll infini.
 *
 * WHY : la section principale de la page créateur. Sort et filtre sont
 *   server-driven (paramètres de la query) — l'autocomplete s'indexe sur
 *   TOUS les jeux du créateur (endpoint dédié, pas seulement la page
 *   courante de playlists). Composant contrôlé : l'état vit dans la route.
 * STRUCTURE :
 *   - Toolbar : sort segmented (Récents / A→Z / Durée) + input autocomplete
 *     "Filtrer par jeu" + bouton clear filtre
 *   - Banner "Filtré : {jeu} · N playlists" quand un filtre est actif
 *   - Liste de `PlaylistAccordion` (1 par playlist)
 *   - Sentinel IntersectionObserver (rootMargin 200px → pre-fetch fluide)
 *   - Empty state si zéro résultat
 * DEPS :
 *   - Props : `playlists`, `uniqueGames`, `totalCount`, `sort`/`onSortChange`,
 *     `gameFilter`/`onGameFilterChange`, `hasNextPage`, `isFetchingNextPage`,
 *     `onLoadMore` (tout contrôlé depuis la route)
 *   - Sous-composant : `PlaylistAccordion`
 */
export function CreatorPlaylistsSection({
  playlists,
  uniqueGames,
  totalCount,
  sort,
  onSortChange,
  gameFilter,
  onGameFilterChange,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: CreatorPlaylistsSectionProps) {
  const sentinelRef = useRef<HTMLDivElement>(null);

  const activeGame = useMemo(
    () => (gameFilter !== null ? uniqueGames.find((g) => g.id === gameFilter) : null),
    [gameFilter, uniqueGames],
  );

  // IntersectionObserver sur le sentinel en bas de liste : déclenche
  // onLoadMore dès que le sentinel devient visible (rootMargin 200px →
  // pre-fetch un peu avant le bottom pour une transition fluide).
  useEffect(() => {
    if (!hasNextPage || isFetchingNextPage) return;
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) onLoadMore();
      },
      { rootMargin: "200px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, onLoadMore]);

  return (
    <section>
      <header className="mb-4">
        <h2 className="font-semibold text-text text-2xl tracking-tight">
          Playlists{" "}
          <span className="ml-1 font-normal text-text-dim text-base tabular-nums">
            ({totalCount})
          </span>
        </h2>
      </header>

      {/* Toolbar : sort + search autocomplete (empilés mobile, alignés
       *  desktop). */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Sort buttons — pattern toggle 3 options. Icônes distinctes pour
         *  chaque mode (évite la confusion Clock=Récents/Durée du pattern
         *  initial). Sparkles évoque "frais/nouveau", Hourglass évoque
         *  "durée écoulée". */}
        <div className="flex items-center gap-1 self-start rounded-pill bg-bg-chip p-0.5">
          <SortButton current={sort} value="recent" onChange={onSortChange} icon={Sparkles}>
            Récents
          </SortButton>
          <SortButton current={sort} value="alpha" onChange={onSortChange} icon={ArrowDownAZ}>
            A → Z
          </SortButton>
          <SortButton current={sort} value="duration" onChange={onSortChange} icon={Hourglass}>
            Durée
          </SortButton>
        </div>

        {/* Filtre par jeu : input + autocomplete sur l'index complet. */}
        {uniqueGames.length > 1 ? (
          <GameFilterAutocomplete
            games={uniqueGames}
            value={gameFilter}
            onChange={onGameFilterChange}
          />
        ) : null}
      </div>

      {/* Banner "Filtré actif". */}
      {activeGame ? (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-button border border-accent-to/30 bg-accent-to/5 px-3 py-2">
          <p className="min-w-0 text-sm text-text">
            <span className="text-text-dim">Filtré :</span>{" "}
            <span className="font-medium">{activeGame.name}</span>{" "}
            <span className="text-text-dim tabular-nums">
              · {totalCount} playlist{totalCount > 1 ? "s" : ""}
            </span>
          </p>
          <button
            type="button"
            onClick={() => onGameFilterChange(null)}
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-pill px-2 font-medium text-text-muted text-xs transition-colors hover:bg-bg-chip-active hover:text-text"
            aria-label="Retirer le filtre"
          >
            <X size={12} strokeWidth={2.5} aria-hidden="true" />
            Tout afficher
          </button>
        </div>
      ) : null}

      {playlists.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-bg-divider/30 bg-bg-elevated/40 px-6 py-10 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-bg-chip/80 text-text-dim">
            <SearchX size={22} strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="font-medium text-base text-text">
              Aucune playlist ne correspond
            </p>
            <p className="text-sm text-text-muted">
              {activeGame
                ? `Essaie un autre jeu ou retire le filtre actif.`
                : `Aucun résultat pour cette combinaison de filtres.`}
            </p>
          </div>
          {activeGame ? (
            <button
              type="button"
              onClick={() => onGameFilterChange(null)}
              className="mt-1 inline-flex h-9 items-center gap-2 rounded-button bg-bg-chip px-4 font-medium text-sm text-text transition-colors hover:bg-bg-chip-active"
            >
              <X size={14} strokeWidth={2} aria-hidden="true" />
              Retirer le filtre
            </button>
          ) : null}
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {playlists.map((playlist) => (
              <PlaylistAccordion key={playlist.id} playlist={playlist} variant="game" />
            ))}
          </div>

          {/* Sentinel : 3 dots qui pulsent doucement quand on attend la
           *  prochaine page. Au repos (juste avant que l'IO observer fire),
           *  une marque visuelle minimale signale qu'il y a plus à venir. */}
          {hasNextPage ? (
            <div
              ref={sentinelRef}
              className="mt-6 flex items-center justify-center py-4"
              aria-live="polite"
            >
              {isFetchingNextPage ? (
                <span className="inline-flex items-center gap-2 text-text-muted text-sm">
                  <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                  Chargement…
                </span>
              ) : (
                <PulsingDots />
              )}
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

/** 3 dots qui pulsent en cascade — signal de chargement à venir, plus
 *  subtil que du texte. Anim désactivée si prefers-reduced-motion. */
function PulsingDots() {
  return (
    <span className="inline-flex items-center gap-1.5" aria-label="Plus de playlists à charger">
      {[0, 1, 2].map((i) => (
        <motion.span
          // biome-ignore lint/suspicious/noArrayIndexKey: 3 static dots
          key={i}
          animate={{ opacity: [0.25, 0.9, 0.25] }}
          transition={{
            duration: 1.4,
            repeat: Number.POSITIVE_INFINITY,
            delay: i * 0.18,
            ease: "easeInOut",
          }}
          className="size-1.5 rounded-full bg-text-dim"
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

interface GameFilterAutocompleteProps {
  games: ReadonlyArray<{ id: number; name: string; slug: string }>;
  value: number | null;
  onChange: (id: number | null) => void;
}

/** Input de filtre avec autocomplete local. Pattern identique à
 *  `GlobalSearch` (clavier ↑↓ Enter Escape, listbox a11y) mais sans
 *  debounce ni fetch — l'index (games) est servi en mémoire par la
 *  route via /v1/creators/<slug>/games/. */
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
          className="absolute top-full right-0 left-0 z-50 mt-2 overflow-hidden rounded-xl border border-bg-divider bg-bg-elevated/75 shadow-popover backdrop-blur-xl"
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

      {focused && query.trim().length > 0 && suggestions.length === 0 ? (
        <div className="absolute top-full right-0 left-0 z-50 mt-2 overflow-hidden rounded-xl border border-bg-divider bg-bg-elevated/75 p-3 shadow-popover backdrop-blur-xl">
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
  icon: LucideIcon;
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
