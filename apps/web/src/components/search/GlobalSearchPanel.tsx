/**
 * Panneau de la recherche globale — backdrop + modal animés (framer-motion).
 *
 * WHY : séparé de `GlobalSearch.tsx` (trigger header) pour sortir framer-motion
 *   du chunk `_layout` monté sur TOUTES les routes. Ce fichier est chargé via
 *   `React.lazy` à la première ouverture (ou préchargé au focus/hover du
 *   trigger) — le panneau ne s'ouvre qu'après interaction client, donc aucun
 *   enjeu SSR.
 * STRUCTURE :
 *   - `GlobalSearchPanel` : `AnimatePresence` + montage conditionnel du modal.
 *     Une fois le chunk chargé, le panneau reste monté (piloté par `open`)
 *     pour préserver l'animation de sortie du modal.
 *   - `GlobalSearchModal` : orchestrateur — state input/highlight, focus mgmt,
 *     keyboard nav, layout du dialog avec portal vers body
 *   - `useGlobalSearchData` (search/) : queries x4 + results + flatItems
 *   - `GlobalSearchEmptyState` (search/) : recents + viewed (avant search)
 *   - `GlobalSearchResults` (search/) : 4 sections de résultats
 *   - `internals.tsx` (search/) : SectionWrapper / InitialBadge / KbdHint /
 *     NoResults (helpers partagés)
 * DEPS :
 *   - Modules `search/` (GlobalSearchEmptyState, GlobalSearchResults,
 *     internals, useGlobalSearchData)
 *   - `useDebounced` (api-client) + `useRecentSearches` + `useRecentlyViewed`
 *   - `useNavigate` (react-router) + `createPortal` (react-dom)
 *   - framer-motion (AnimatePresence), useFocusTrap et useReducedMotion
 */

import { useDebounced } from "@gamestackr/api-client";
import { AnimatePresence, motion, useIsPresent } from "framer-motion";
import { ChevronRight, Loader2, Search, X } from "lucide-react";
import { type RefObject, useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import { RetryNotice } from "@/components/LoadMore";
import { QueryError } from "@/components/QueryError";
import { easeOut, motionDuration } from "@/lib/motion";
import { useFocusTrap } from "@/lib/useFocusTrap";
import { useRecentlyViewed } from "@/lib/useRecentlyViewed";
import { useRecentSearches } from "@/lib/useRecentSearches";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { useScrollLock } from "@/lib/useScrollLock";
import { GlobalSearchEmptyState } from "./GlobalSearchEmptyState";
import { GlobalSearchResults } from "./GlobalSearchResults";
import { GlobalSearchNoResults, KbdHint, SearchPending } from "./internals";
import { type FlatItem, useGlobalSearchData } from "./useGlobalSearchData";

const MIN_QUERY_LENGTH = 2;

interface GlobalSearchModalProps {
  onClose: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
}

interface GlobalSearchPanelProps extends GlobalSearchModalProps {
  open: boolean;
}

export function GlobalSearchPanel({ open, ...props }: GlobalSearchPanelProps) {
  return <AnimatePresence>{open ? <GlobalSearchModal {...props} /> : null}</AnimatePresence>;
}

function GlobalSearchModal({ onClose, triggerRef }: GlobalSearchModalProps) {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [query, setQuery] = useState("");
  const [highlighted, setHighlighted] = useState<FlatItem>();
  const inputRef = useRef<HTMLInputElement>(null);
  const present = useIsPresent();
  const containerRef = useFocusTrap<HTMLDivElement>({
    initialFocus: inputRef,
    fallbackFocus: triggerRef,
    onEscape: onClose,
    active: present,
  });
  const listboxId = useId();
  const hintId = useId();
  const trimmedQuery = query.trim();
  const debouncedQuery = useDebounced(trimmedQuery, 250);
  const { items: recentSearches, add: addRecent, remove: removeRecent } = useRecentSearches();
  const { items: recentlyViewed } = useRecentlyViewed();

  // Verrou scroll body pendant l'ouverture (le modal monte/démonte avec
  // l'AnimatePresence parent) — évite le double-scroll du contenu derrière.
  useScrollLock(present);

  const isSearching = trimmedQuery.length >= MIN_QUERY_LENGTH;
  const settled = isSearching && trimmedQuery === debouncedQuery;

  // Data : useQueries x4 + results + flatItems — extrait dans le hook.
  const { results, flatItems, isFetching, isError, hasAnyResult, firstQueryHasData, retryFailed } =
    useGlobalSearchData(debouncedQuery, settled);

  const pending = isSearching && (!settled || (isFetching && !hasAnyResult));
  const showResults = settled && hasAnyResult;
  // Les quatre rubriques arrivent séparément. Si des jeux s’insèrent avant le
  // studio choisi, Entrée doit toujours ouvrir ce studio.
  const highlightedIdx =
    showResults && highlighted
      ? flatItems.findIndex(
          ({ kind, slug }) => kind === highlighted.kind && slug === highlighted.slug,
        )
      : -1;

  function changeQuery(value: string) {
    setQuery(value);
    setHighlighted(undefined);
  }

  const navigateTo = useCallback(
    (kind: string, slug: string) => {
      const trimmed = debouncedQuery.trim();
      if (trimmed) addRecent(trimmed);
      onClose();
      const path =
        kind === "game"
          ? `/games/${slug}`
          : kind === "company"
            ? `/studios/${slug}`
            : kind === "creator"
              ? `/creators/${slug}`
              : `/franchises/${slug}`;
      navigate(path);
    },
    [navigate, onClose, debouncedQuery, addRecent],
  );

  const submitGlobalSearch = useCallback(() => {
    const trimmed = query.trim();
    if (!trimmed) return;
    addRecent(trimmed);
    navigate(`/browse?search=${encodeURIComponent(trimmed)}`, { state: { focusResults: true } });
    onClose();
  }, [navigate, query, onClose, addRecent]);

  // Auto-scroll : quand highlightedIdx change via ↑/↓, l'option focusée doit
  // rester visible dans la listbox scrollable. `block: "nearest"` ne scroll
  // que si nécessaire (élément déjà visible → no-op), ce qui évite des
  // jumps inutiles quand l'utilisateur navigue dans la zone visible.
  useEffect(() => {
    if (highlightedIdx < 0) return;
    const el = document.getElementById(`${listboxId}-option-${highlightedIdx}`);
    el?.scrollIntoView({ block: "nearest", behavior: "auto" });
  }, [highlightedIdx, listboxId]);

  // Les boutons gardent le comportement natif d’Entrée. Les flèches ne
  // pilotent la sélection que dans le champ et hors composition de texte.
  function onInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (
      event.nativeEvent.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!showResults) return;
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      const next = Math.min(highlightedIdx + direction, flatItems.length - 1);
      setHighlighted(flatItems[next]);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const target = flatItems[highlightedIdx];
      if (target && settled) navigateTo(target.kind, target.slug);
      else submitGlobalSearch();
    }
  }

  function retrySearch() {
    inputRef.current?.focus();
    setHighlighted(undefined);
    retryFailed();
  }

  // Portal vers document.body : le `<header>` du site applique
  // `backdrop-blur` qui crée un nouveau containing block CSS pour les
  // descendants `position: fixed`. Sans portal, notre backdrop serait
  // positionné relatif au header (donc invisible / inaccessible).
  // L'AnimatePresence parent reste fonctionnel car le portal change
  // juste WHERE on rend, pas la lifecycle React du composant.
  if (typeof document === "undefined") return null;

  return createPortal(
    <>
      {/* Backdrop blur + click outside ferme. z-[60] global, au-dessus
       *  du header (z-50) et de tout le reste du chrome. */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={reduceMotion ? undefined : { opacity: 0 }}
        transition={{ duration: reduceMotion ? 0 : motionDuration.fast, ease: easeOut }}
        onClick={onClose}
        className="fixed inset-0 z-[60] cursor-pointer bg-overlay-strong"
        aria-hidden="true"
      />
      <motion.div
        ref={containerRef}
        inert={!present}
        role="dialog"
        aria-modal={present}
        aria-label="Recherche globale"
        initial={reduceMotion ? false : { opacity: 0, y: -8, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={
          reduceMotion
            ? undefined
            : { opacity: 0, y: -6, transition: { duration: motionDuration.fast, ease: easeOut } }
        }
        transition={{ duration: reduceMotion ? 0 : motionDuration.normal, ease: easeOut }}
        className="-translate-x-1/2 fixed top-4 left-1/2 z-[61] flex w-[min(640px,calc(100%-1.5rem))] max-h-[calc(100dvh-2rem)] sm:top-[10dvh] sm:max-h-[80dvh] flex-col overflow-hidden rounded-modal border border-bg-divider bg-bg-elevated shadow-popover"
      >
        {/* Input header */}
        <div className="flex h-14 shrink-0 items-center gap-2 border-bg-divider/60 border-b pr-2 pl-3 sm:gap-3 sm:px-4">
          {isFetching && isSearching ? (
            <Loader2
              size={18}
              className="shrink-0 animate-spin text-text-muted"
              strokeWidth={2}
              aria-hidden="true"
            />
          ) : (
            <Search
              size={18}
              className="shrink-0 text-text-muted"
              strokeWidth={2}
              aria-hidden="true"
            />
          )}
          <input
            ref={inputRef}
            onKeyDown={onInputKeyDown}
            type="text"
            role="combobox"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            value={query}
            onChange={(event) => changeQuery(event.target.value)}
            onBlur={(event) => {
              if (containerRef.current?.contains(event.relatedTarget)) setHighlighted(undefined);
            }}
            placeholder="Jeu, studio, créateur…"
            aria-label="Recherche globale"
            aria-describedby={hintId}
            aria-autocomplete="list"
            aria-expanded={showResults}
            aria-controls={showResults ? listboxId : undefined}
            aria-activedescendant={
              showResults && highlightedIdx >= 0
                ? `${listboxId}-option-${highlightedIdx}`
                : undefined
            }
            className="h-10 min-w-0 flex-1 text-ellipsis rounded bg-transparent px-1 text-base text-text placeholder:text-text-dim"
          />
          {query.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                changeQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Effacer la recherche"
              className="pressable grid size-11 shrink-0 place-items-center rounded-button text-text-muted hover:bg-bg-chip hover:text-text"
            >
              <X size={16} strokeWidth={2.5} aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            aria-label="Fermer la recherche"
            onClick={onClose}
            className="pressable inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-button px-1 text-text-muted hover:text-accent"
          >
            <span className="font-medium text-sm sm:hidden">Fermer</span>
            <kbd className="hidden rounded-md bg-bg-chip px-1.5 py-0.5 font-medium font-mono text-xs sm:block">
              Esc
            </kbd>
          </button>
        </div>

        <p id={hintId} className="sr-only">
          Tape au moins {MIN_QUERY_LENGTH} caractères. Utilise les flèches haut et bas pour choisir
          une suggestion, puis Entrée pour l’ouvrir.
        </p>
        <p role="status" className="sr-only">
          {showResults && !isFetching
            ? `${flatItems.length} suggestion${flatItems.length > 1 ? "s" : ""}`
            : null}
        </p>

        {/* Body */}
        <div className="min-h-0 overflow-y-auto overscroll-contain">
          {!isSearching ? (
            <GlobalSearchEmptyState
              recentSearches={recentSearches}
              recentlyViewed={recentlyViewed}
              onPickQuery={(q) => {
                changeQuery(q);
                inputRef.current?.focus();
              }}
              onRemoveRecent={(q) => {
                removeRecent(q);
                inputRef.current?.focus();
              }}
              onNavigateGame={(slug) => navigateTo("game", slug)}
            />
          ) : pending ? (
            <SearchPending />
          ) : isError && !hasAnyResult ? (
            <QueryError
              title="Erreur de chargement"
              description="La recherche est momentanément indisponible."
              onRetry={retrySearch}
            />
          ) : !hasAnyResult && firstQueryHasData ? (
            <GlobalSearchNoResults query={debouncedQuery} />
          ) : (
            <>
              {isError && !isFetching && (
                <div className="px-4">
                  <RetryNotice message="Résultats incomplets." onRetry={retrySearch} />
                </div>
              )}
              <div id={listboxId} role="listbox" aria-label="Résultats de recherche">
                <GlobalSearchResults
                  results={results}
                  query={debouncedQuery}
                  highlightedIdx={highlightedIdx}
                  onHover={(index) => setHighlighted(flatItems[index])}
                  onNavigate={navigateTo}
                  listboxId={listboxId}
                />
              </div>
            </>
          )}
        </div>

        {/* Footer hints */}
        <div className="hidden h-11 shrink-0 has-[button]:flex sm:flex items-center justify-between gap-3 border-bg-divider/40 border-t bg-bg-chip/40 px-4 text-xs text-text-muted">
          <div className="hidden items-center gap-4 sm:flex">
            <KbdHint keys={["↑", "↓"]} label="Naviguer" />
            <KbdHint keys={["↵"]} label="Ouvrir" />
            <KbdHint keys={["Esc"]} label="Fermer" />
          </div>
          {showResults ? (
            <button
              type="button"
              onClick={submitGlobalSearch}
              className="ml-auto inline-flex min-h-11 items-center gap-1 rounded-button px-1 font-medium text-accent text-xs transition-colors hover:text-accent-hover focus-visible:-outline-offset-2"
            >
              Voir tous les résultats
              <ChevronRight size={12} strokeWidth={2.5} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </motion.div>
    </>,
    document.body,
  );
}
