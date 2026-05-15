import { useDebounced } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { useQuery } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { apiFetch } from "@/api/client";
import { cn } from "@/lib/cn";
import { GameImage } from "./GameImage";

type Game = components["schemas"]["Game"];
type PaginatedGames = components["schemas"]["PaginatedGameList"];

interface GlobalSearchProps {
  /** Largeur appliquée au container. Permet au Header de la dimensionner
   *  différemment selon le breakpoint (flex-1 mobile, max-w-md desktop). */
  className?: string;
}

const MIN_QUERY_LENGTH = 2;
const AUTOCOMPLETE_LIMIT = 6;

/** Search globale accessible depuis le Header de l'app : input avec auto-
 * complete inline qui propose les meilleurs jeux qui matchent. Click sur
 * un résultat → navigue à la fiche jeu. Submit (Enter sans sélection) ou
 * "Voir tous les N résultats" → navigue vers `/browse?search=X` qui hydrate
 * automatiquement le filtre de recherche du catalogue.
 *
 * Comportement :
 * - Debounce 250ms avant fetch (évite de spammer l'API à chaque keystroke).
 * - Dropdown ouvert tant que l'input est focus + au moins MIN_QUERY_LENGTH
 *   chars + des résultats.
 * - Navigation clavier : ↑ ↓ pour highlight, Enter valide (jeu sélectionné
 *   sinon recherche globale), Escape ferme et blur.
 * - Click extérieur : ferme le dropdown.
 */
export function GlobalSearch({ className }: GlobalSearchProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  // Debounce 250ms — fast feel sans saturer le backend (search est cher en
  // FTS sur PostgreSQL/MariaDB sur 300+ jeux).
  const debouncedQuery = useDebounced(query, 250);

  const { data } = useQuery({
    queryKey: ["games-autocomplete", debouncedQuery],
    queryFn: () =>
      apiFetch<PaginatedGames>(
        `/v1/games/?search=${encodeURIComponent(debouncedQuery)}&page_size=${AUTOCOMPLETE_LIMIT}`,
      ),
    enabled: debouncedQuery.length >= MIN_QUERY_LENGTH,
    staleTime: 30_000, // 30s — la recherche change rarement instantanément
  });

  const results: Game[] = data?.results ?? [];
  // La pagination est cursor-based → pas de `count` total exposé. On déduit
  // qu'il y a "plus de résultats" si une page suivante existe (next non-null).
  const hasMoreResults = Boolean(data?.next);
  const showDropdown =
    focused && debouncedQuery.length >= MIN_QUERY_LENGTH && results.length > 0;

  // Reset le highlight quand les résultats changent (sinon on peut pointer
  // sur un index obsolète après refresh).
  useEffect(() => {
    setHighlightedIdx(-1);
  }, [results.length]);

  // Fermeture du dropdown au clic extérieur.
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

  const goToGame = (slug: string | undefined) => {
    if (!slug) return;
    setQuery("");
    setFocused(false);
    inputRef.current?.blur();
    navigate(`/games/${slug}`);
  };

  const goToBrowseSearch = () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setQuery("");
    setFocused(false);
    inputRef.current?.blur();
    navigate(`/browse?search=${encodeURIComponent(trimmed)}`);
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
      // -1 (input) → 0 (1er résultat) → ... → results.length-1 → results.length (CTA "Voir tous")
      setHighlightedIdx((i) => Math.min(i + 1, results.length));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIdx((i) => Math.max(i - 1, -1));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (highlightedIdx >= 0 && highlightedIdx < results.length) {
        const slug = results[highlightedIdx]?.slug;
        goToGame(slug);
      } else {
        // -1 (rien sélectionné) OU results.length (CTA "Voir tous") → submit
        goToBrowseSearch();
      }
    }
  };

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <div
        className={cn(
          "flex h-10 items-center rounded-pill bg-bg-elevated px-3 transition-colors",
          focused && "ring-2 ring-accent-to/30",
        )}
      >
        <Search size={16} className="text-text-muted" strokeWidth={2} aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onKeyDown={handleKey}
          placeholder="Rechercher un jeu..."
          aria-label="Rechercher un jeu"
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
            <X size={14} strokeWidth={2.5} />
          </button>
        ) : null}
      </div>

      {showDropdown ? (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Résultats de recherche"
          // shadow-popover + rounded + bg-elevated = élévation cohérente
          // avec les dropdowns (ThemeToggle, Avatar menu).
          className="absolute top-full right-0 left-0 z-50 mt-2 overflow-hidden rounded-xl border border-bg-divider bg-bg-elevated shadow-popover"
        >
          {results.map((game, i) => {
            const isHighlighted = i === highlightedIdx;
            return (
              <button
                key={game.id}
                type="button"
                role="option"
                aria-selected={isHighlighted}
                id={`${listboxId}-option-${i}`}
                // onMouseDown plutôt que onClick : se déclenche AVANT le
                // blur de l'input qui fermerait le dropdown via le
                // outside-click handler — sinon le clic est avalé.
                onMouseDown={(e) => {
                  e.preventDefault();
                  goToGame(game.slug);
                }}
                onMouseEnter={() => setHighlightedIdx(i)}
                className={cn(
                  "flex w-full items-center gap-3 px-3 py-2 text-left transition-colors",
                  isHighlighted && "bg-bg-chip",
                )}
              >
                <div className="h-12 w-9 shrink-0 overflow-hidden rounded">
                  <GameImage
                    slug={game.slug ?? ""}
                    name={game.name}
                    assets={game.assets}
                    preferredType="LIBRARY"
                    aspectRatio="portrait"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-sm text-text">{game.name}</p>
                  {game.first_release_year ? (
                    <p className="truncate text-text-dim text-xs tabular-nums">
                      {game.first_release_year}
                    </p>
                  ) : null}
                </div>
              </button>
            );
          })}
          {/* CTA "Voir tous" affiché s'il y a une page suivante (donc plus
           *  de 6 résultats potentiels) OU si l'utilisateur veut accéder à
           *  la page browse avec ses filtres. La pagination cursor ne donne
           *  pas le `count` total — on affiche un label générique. */}
          {hasMoreResults ? (
            <button
              type="button"
              role="option"
              aria-selected={highlightedIdx === results.length}
              id={`${listboxId}-option-${results.length}`}
              onMouseDown={(e) => {
                e.preventDefault();
                goToBrowseSearch();
              }}
              onMouseEnter={() => setHighlightedIdx(results.length)}
              className={cn(
                "flex w-full items-center gap-2 border-bg-divider border-t px-3 py-2.5 text-left font-medium text-accent-from text-sm transition-colors",
                highlightedIdx === results.length && "bg-bg-chip",
              )}
            >
              <Search size={14} strokeWidth={2.25} aria-hidden="true" />
              <span>
                Voir tous les résultats pour{" "}
                <span className="italic">« {query.trim()} »</span>
              </span>
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Pas de résultat mais query suffisamment long → afficher un mini
       *  empty state inline. Évite l'effet "dropdown qui clignote" entre
       *  les frappes. */}
      {focused &&
      debouncedQuery.length >= MIN_QUERY_LENGTH &&
      data &&
      results.length === 0 ? (
        <div className="absolute top-full right-0 left-0 z-50 mt-2 overflow-hidden rounded-xl border border-bg-divider bg-bg-elevated p-4 shadow-popover">
          <p className="text-center text-sm text-text-muted">
            Aucun résultat pour{" "}
            <span className="italic">« {debouncedQuery} »</span>
          </p>
          <p className="mt-1 text-center text-text-dim text-xs">
            Essayez avec d'autres mots-clés.
          </p>
        </div>
      ) : null}
    </div>
  );
}
