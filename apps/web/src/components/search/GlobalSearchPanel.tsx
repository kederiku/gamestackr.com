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
 *   - framer-motion (AnimatePresence + useReducedMotion)
 */

import { useDebounced } from "@gamestackr/api-client";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronRight, Loader2, Search, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import { useRecentlyViewed } from "@/lib/useRecentlyViewed";
import { useRecentSearches } from "@/lib/useRecentSearches";
import { useScrollLock } from "@/lib/useScrollLock";
import { GlobalSearchEmptyState } from "./GlobalSearchEmptyState";
import { GlobalSearchResults } from "./GlobalSearchResults";
import { GlobalSearchError, GlobalSearchNoResults, KbdHint } from "./internals";
import { useGlobalSearchData } from "./useGlobalSearchData";

const MIN_QUERY_LENGTH = 2;

interface GlobalSearchPanelProps {
  open: boolean;
  onClose: () => void;
}

export function GlobalSearchPanel({ open, onClose }: GlobalSearchPanelProps) {
  return <AnimatePresence>{open ? <GlobalSearchModal onClose={onClose} /> : null}</AnimatePresence>;
}

interface GlobalSearchModalProps {
  onClose: () => void;
}

function GlobalSearchModal({ onClose }: GlobalSearchModalProps) {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [query, setQuery] = useState("");
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  // Élément qui avait le focus à l'ouverture (typiquement le bouton trigger
  // dans le header). Restauré au démontage pour respecter WCAG 2.4.3
  // (Focus Order — un dialog doit rendre le focus à son déclencheur).
  const previousActiveRef = useRef<HTMLElement | null>(null);
  const listboxId = useId();
  const debouncedQuery = useDebounced(query, 250);
  const { items: recentSearches, add: addRecent, remove: removeRecent } = useRecentSearches();
  const { items: recentlyViewed } = useRecentlyViewed();

  // Verrou scroll body pendant l'ouverture (le modal monte/démonte avec
  // l'AnimatePresence parent) — évite le double-scroll du contenu derrière.
  useScrollLock();

  const isSearching = debouncedQuery.length >= MIN_QUERY_LENGTH;

  // Focus l'input au mount (autoFocus est cassé dans certaines anim).
  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, []);

  // Focus management : capture le focus à l'ouverture (déclencheur ⌘K ou
  // bouton trigger), restaure à la fermeture. Sans ça, après Esc le focus
  // tombe sur <body> et le user clavier doit reTabber depuis le début.
  useEffect(() => {
    previousActiveRef.current = document.activeElement as HTMLElement | null;
    return () => {
      previousActiveRef.current?.focus();
    };
  }, []);

  // Data : useQueries x4 + results + flatItems — extrait dans le hook.
  const { results, flatItems, isFetching, isError, hasAnyResult, firstQueryHasData } =
    useGlobalSearchData(debouncedQuery, isSearching);

  // Reset highlight quand la requête (donc la liste de résultats) change
  // (pattern React "ajuster un state pendant le render" plutôt qu'un effet —
  // évite un render supplémentaire et la dep "extra" signalée par Biome) :
  // sinon highlightedIdx reste sur l'ancien index quand l'utilisateur affine
  // sa requête → Enter navigue vers le mauvais résultat + aria-activedescendant
  // pointe sur une option obsolète. `debouncedQuery` est un primitif stable.
  const [prevQuery, setPrevQuery] = useState(debouncedQuery);
  if (debouncedQuery !== prevQuery) {
    setPrevQuery(debouncedQuery);
    setHighlightedIdx(-1);
  }

  const close = useCallback(() => {
    setQuery("");
    onClose();
  }, [onClose]);

  // Focus trap : cycle Tab / Shift+Tab à l'intérieur du dialog. Sans ça,
  // l'utilisateur clavier peut sortir du modal (Tab vers les éléments
  // derrière le backdrop), comportement non-conforme à WCAG 2.1.2 et
  // déroutant car le contenu derrière n'est pas censé être accessible.
  // Récupère les focusables à chaque keydown (DOM change selon le contenu
  // affiché : présence/absence du bouton clear, nombre d'items résultats).
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab" || !containerRef.current) return;
    const focusables = containerRef.current.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  };

  const navigateTo = useCallback(
    (kind: string, slug: string) => {
      const trimmed = debouncedQuery.trim();
      if (trimmed) addRecent(trimmed);
      close();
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
    [navigate, close, debouncedQuery, addRecent],
  );

  const submitGlobalSearch = useCallback(() => {
    const trimmed = query.trim();
    if (!trimmed) return;
    addRecent(trimmed);
    // Navigate AVANT close : sinon `close()` fait `setQuery("")` qui
    // re-render le composant, l'AnimatePresence parent peut perdre la
    // référence et la navigation est bloquée. L'ordre nav→close
    // garantit que React Router enregistre la nouvelle URL d'abord.
    navigate(`/browse?search=${encodeURIComponent(trimmed)}`);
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

  // Keyboard global : ↑↓ Enter Esc — agit tant que la modal est ouverte,
  // peu importe quel élément est focused dans la modal (input, item
  // hovered, etc.). `useRef` pour capturer la valeur live de
  // highlightedIdx / flatItems / handlers sans dépendre du closure
  // (qui se reformerait à chaque keydown et invaliderait l'event listener).
  const stateRef = useRef({
    highlightedIdx,
    flatItems,
    navigateTo,
    submitGlobalSearch,
    onClose,
  });
  stateRef.current = {
    highlightedIdx,
    flatItems,
    navigateTo,
    submitGlobalSearch,
    onClose,
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        stateRef.current.onClose();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightedIdx((i) => Math.min(i + 1, stateRef.current.flatItems.length - 1));
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightedIdx((i) => Math.max(i - 1, -1));
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        const {
          highlightedIdx: idx,
          flatItems: items,
          navigateTo: nav,
          submitGlobalSearch: submit,
        } = stateRef.current;
        if (idx >= 0 && idx < items.length) {
          const target = items[idx];
          if (target) nav(target.kind, target.slug);
        } else {
          submit();
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const showEmptyState = !isSearching;
  // Erreur réseau / 5xx sur au moins un endpoint : on l'affiche tant qu'aucun
  // résultat n'a pu être récupéré (sinon on laisse voir le partiel chargé).
  const showError = isSearching && !isFetching && isError && !hasAnyResult;
  const showNoResults = isSearching && !isFetching && !hasAnyResult && firstQueryHasData;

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
        animate={reduceMotion ? undefined : { opacity: 1 }}
        exit={reduceMotion ? undefined : { opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={close}
        // Backdrop opaque (bg-black/70) + saturation atténuée + blur md
        // pour assombrir vraiment le contenu derrière et focaliser
        // l'utilisateur sur la modal. `cursor-pointer` signale que
        // cliquer ferme.
        className="fixed inset-0 z-[60] cursor-pointer bg-black/70 backdrop-blur-md backdrop-saturate-50"
        aria-hidden="true"
      />
      <motion.div
        ref={containerRef}
        onKeyDown={handleKeyDown}
        role="dialog"
        aria-modal="true"
        aria-label="Recherche globale"
        initial={reduceMotion ? false : { opacity: 0, y: -12, scale: 0.97 }}
        animate={reduceMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
        exit={reduceMotion ? undefined : { opacity: 0, y: -8, scale: 0.98 }}
        transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
        className="-translate-x-1/2 fixed top-[10vh] left-1/2 z-[61] flex w-[min(640px,calc(100vw-2rem))] max-h-[80vh] flex-col overflow-hidden rounded-2xl border border-bg-divider bg-bg-elevated shadow-[0_24px_80px_-12px_rgba(0,0,0,0.5)] ring-1 ring-accent-to/10"
      >
        {/* Input header */}
        <div className="flex h-14 items-center gap-3 border-bg-divider/60 border-b px-4">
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
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            // Keyboard handler géré au niveau window (cf. useEffect plus
            // haut) pour rester fonctionnel même si le focus quitte
            // l'input (hover sur un item de résultat, etc.).
            placeholder="Rechercher un jeu, studio, créateur, franchise…"
            aria-label="Recherche globale"
            aria-autocomplete="list"
            aria-controls={listboxId}
            aria-activedescendant={
              highlightedIdx >= 0 ? `${listboxId}-option-${highlightedIdx}` : undefined
            }
            // Inline `style outline: none` pour battre la règle globale
            // `input:focus-visible { outline: 2px solid var(--color-accent-to) }`
            // de globals.css (Tailwind `focus-visible:outline-none` ne suffit
            // pas — l'ordre de cascade joue contre nous). L'input EST focused
            // au mount → l'outline accent avec offset 2px était partiellement
            // clippé par `overflow-hidden` du modal, créant le visuel "haut
            // du ring violet qui manque". Suppression complète : l'input est
            // entouré de la border-b grise du header de modal qui suffit.
            style={{ outline: "none", outlineOffset: 0 }}
            className="h-full flex-1 bg-transparent text-base text-text placeholder:text-text-dim"
          />
          {query.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Effacer la recherche"
              className="shrink-0 rounded-md p-1 text-text-muted hover:bg-bg-chip hover:text-text"
            >
              <X size={16} strokeWidth={2.5} aria-hidden="true" />
            </button>
          ) : null}
          <kbd className="shrink-0 rounded-md border border-bg-divider/60 bg-bg-chip px-1.5 py-0.5 font-medium font-mono text-[10px] text-text-muted">
            Esc
          </kbd>
        </div>

        {/* Body */}
        <div
          id={listboxId}
          role="listbox"
          aria-label="Résultats de recherche"
          className="max-h-[calc(80vh-3.5rem-2.5rem)] overflow-y-auto"
        >
          {showEmptyState ? (
            <GlobalSearchEmptyState
              recentSearches={recentSearches}
              recentlyViewed={recentlyViewed}
              onPickQuery={(q) => setQuery(q)}
              onRemoveRecent={removeRecent}
              onNavigateGame={(slug) => navigateTo("game", slug)}
            />
          ) : showError ? (
            <GlobalSearchError />
          ) : showNoResults ? (
            <GlobalSearchNoResults query={debouncedQuery} />
          ) : (
            <GlobalSearchResults
              results={results}
              query={debouncedQuery}
              highlightedIdx={highlightedIdx}
              onHover={setHighlightedIdx}
              onNavigate={navigateTo}
              listboxId={listboxId}
            />
          )}
        </div>

        {/* Footer hints */}
        <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-bg-divider/40 border-t bg-bg-chip/40 px-4 text-[11px] text-text-muted">
          <div className="hidden items-center gap-4 sm:flex">
            <KbdHint keys={["↑", "↓"]} label="Naviguer" />
            <KbdHint keys={["↵"]} label="Ouvrir" />
            <KbdHint keys={["Esc"]} label="Fermer" />
          </div>
          {isSearching && hasAnyResult ? (
            <button
              type="button"
              onClick={submitGlobalSearch}
              className="ml-auto inline-flex items-center gap-1 font-medium text-accent-to text-xs transition-colors hover:text-accent-from"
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
