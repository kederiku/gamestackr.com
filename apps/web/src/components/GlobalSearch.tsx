import { useDebounced } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { useQueries } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ChevronRight,
  Clock,
  Eye,
  Film,
  Gamepad2,
  Library,
  Loader2,
  Search,
  TriangleAlert,
  Users,
  X,
} from "lucide-react";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import { apiFetch } from "@/api/client";
import { cn } from "@/lib/cn";
import { gameCategoryLabel } from "@/lib/gameCategoryLabels";
import { highlightMatch } from "@/lib/highlightMatch";
import { useRecentSearches } from "@/lib/useRecentSearches";
import { useRecentlyViewed } from "@/lib/useRecentlyViewed";
import { GameImage } from "./GameImage";

type Game = components["schemas"]["Game"];
type PaginatedGames = components["schemas"]["PaginatedGameList"];
type PaginatedCompanies = components["schemas"]["PaginatedCompanyList"];
type PaginatedCreators = components["schemas"]["PaginatedCreatorList"];
type PaginatedFranchises = components["schemas"]["PaginatedFranchiseList"];

interface GlobalSearchProps {
  className?: string;
}

const MIN_QUERY_LENGTH = 2;
const PER_CATEGORY_LIMIT = 5;

/**
 * Recherche globale multi-entités — trigger dans le header, modal centrée.
 *
 * WHY : pattern Linear / Vercel / GitHub. Point d'entrée unique pour
 *   trouver n'importe quoi dans l'app (jeux, studios, créateurs, franchises)
 *   sans devoir naviguer dans la taxonomie. Raccourci ⌘K / Ctrl+K global.
 * STRUCTURE :
 *   - Trigger button dans le header (icône Search + raccourci affiché)
 *   - Modal portal vers `document.body` (le `backdrop-blur` du header crée
 *     un containing block CSS qui casserait `position: fixed` sinon)
 *   - Backdrop opaque (bg-black/70) + input search avec spinner
 *   - 4 sections résultats groupées (Jeux, Studios, Créateurs, Franchises),
 *     limit 5/section, fetch parallèle via useQueries
 *   - État vide : recherches récentes (localStorage) + jeux vus récemment
 *   - Highlighting des termes matched (mark)
 *   - Nav clavier : ↑↓ Enter Esc, raccourci global ⌘K / Ctrl+K
 *   - Anim fade+scale framer-motion, respecte prefers-reduced-motion
 * DEPS :
 *   - `useQueries` (4 fetchs parallèles via `apiFetch`)
 *   - `useDebounced` (api-client)
 *   - `useRecentSearches` + `useRecentlyViewed` (localStorage)
 *   - `useNavigate` (react-router)
 */
export function GlobalSearch({ className }: GlobalSearchProps) {
  const [open, setOpen] = useState(false);

  // Raccourci clavier global ⌘K / Ctrl+K. Bloqué si l'utilisateur tape
  // déjà dans un input/textarea/contenteditable (sinon on intercepte les
  // raccourcis natifs du navigateur dans les champs).
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const isShortcut = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
      if (!isShortcut) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName.toLowerCase();
      if (tag === "input" || tag === "textarea" || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      setOpen(true);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <div className={cn("relative", className)}>
      <GlobalSearchTrigger onClick={() => setOpen(true)} />
      <AnimatePresence>
        {open ? <GlobalSearchModal onClose={() => setOpen(false)} /> : null}
      </AnimatePresence>
    </div>
  );
}

interface GlobalSearchTriggerProps {
  onClick: () => void;
}

/** Bouton "pill" qui remplace l'input du header. Ressemble à un champ
 *  search inactif (search icon + placeholder + kbd hint à droite). Click
 *  ouvre la modal. Hide kbd hint sur mobile (manque de place). */
function GlobalSearchTrigger({ onClick }: GlobalSearchTriggerProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Ouvrir la recherche (raccourci Ctrl+K)"
      className="group/trigger flex h-10 w-full items-center gap-2.5 rounded-pill border border-bg-divider/40 bg-bg-elevated/60 px-3 text-left text-sm text-text-dim transition-all hover:border-bg-divider hover:bg-bg-elevated hover:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-to/40"
    >
      <Search
        size={16}
        strokeWidth={2}
        aria-hidden="true"
        className="text-text-muted transition-colors group-hover/trigger:text-accent-to"
      />
      <span className="flex-1 truncate">Rechercher un jeu, studio…</span>
      <kbd
        aria-hidden="true"
        className="hidden items-center gap-0.5 rounded-md border border-bg-divider/60 bg-bg-chip px-1.5 py-0.5 font-medium font-mono text-[10px] text-text-muted shadow-sm sm:inline-flex"
      >
        <span className="text-xs">⌘</span>K
      </kbd>
    </button>
  );
}

interface GlobalSearchModalProps {
  onClose: () => void;
}

interface SearchResults {
  games: Game[];
  companies: Array<{ slug: string; name: string }>;
  creators: Array<{ slug: string; name: string }>;
  franchises: Array<{ slug: string; name: string }>;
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

  // Auto-scroll : quand highlightedIdx change via ↑/↓, l'option focusée doit
  // rester visible dans la listbox scrollable. `block: "nearest"` ne scroll
  // que si nécessaire (élément déjà visible → no-op), ce qui évite des
  // jumps inutiles quand l'utilisateur navigue dans la zone visible.
  useEffect(() => {
    if (highlightedIdx < 0) return;
    const el = document.getElementById(`${listboxId}-option-${highlightedIdx}`);
    el?.scrollIntoView({ block: "nearest", behavior: "auto" });
  }, [highlightedIdx, listboxId]);

  // Keyboard handler global tant que la modal est ouverte. Au niveau
  // window plutôt que sur l'input parce que le focus peut sortir de
  // l'input (click dans la zone results, etc.) — les ↑↓ Enter doivent
  // continuer à fonctionner. Esc fait toujours partie du pack.
  // Ce useEffect est défini plus bas pour avoir accès à
  // flatItems / navigateTo / submitGlobalSearch dans la closure.

  // 4 fetches en parallèle. Chaque endpoint a son propre throttle / cache
  // TanStack. Le composant ne se ré-rend qu'une fois que les 4 reviennent
  // (ou qu'on a un état partiel).
  const queries = useQueries({
    queries: [
      {
        queryKey: ["global-search", "games", debouncedQuery],
        queryFn: () =>
          apiFetch<PaginatedGames>(
            `/v1/games/?search=${encodeURIComponent(debouncedQuery)}&page_size=${PER_CATEGORY_LIMIT}`,
          ),
        enabled: isSearching,
        staleTime: 30_000,
      },
      {
        queryKey: ["global-search", "companies", debouncedQuery],
        queryFn: () =>
          apiFetch<PaginatedCompanies>(
            `/v1/companies/?search=${encodeURIComponent(debouncedQuery)}&page_size=${PER_CATEGORY_LIMIT}`,
          ),
        enabled: isSearching,
        staleTime: 30_000,
      },
      {
        queryKey: ["global-search", "creators", debouncedQuery],
        queryFn: () =>
          apiFetch<PaginatedCreators>(
            `/v1/creators/?search=${encodeURIComponent(debouncedQuery)}&page_size=${PER_CATEGORY_LIMIT}`,
          ),
        enabled: isSearching,
        staleTime: 30_000,
      },
      {
        queryKey: ["global-search", "franchises", debouncedQuery],
        queryFn: () =>
          apiFetch<PaginatedFranchises>(
            `/v1/franchises/?search=${encodeURIComponent(debouncedQuery)}&page_size=${PER_CATEGORY_LIMIT}`,
          ),
        enabled: isSearching,
        staleTime: 30_000,
      },
    ],
  });
  const isFetching = queries.some((q) => q.isFetching);

  const results: SearchResults = useMemo(
    () => ({
      games: (queries[0]?.data?.results as Game[] | undefined) ?? [],
      companies: (queries[1]?.data?.results as SearchResults["companies"] | undefined) ?? [],
      creators: (queries[2]?.data?.results as SearchResults["creators"] | undefined) ?? [],
      franchises: (queries[3]?.data?.results as SearchResults["franchises"] | undefined) ?? [],
    }),
    [queries],
  );

  // Liste plate des items navigables pour gérer ↑↓ across sections.
  // Chaque entrée a un `kind` + `slug` pour piloter la navigation à
  // l'Enter, et un ordre de hover stable.
  const flatItems = useMemo(() => {
    const items: Array<{ kind: "game" | "company" | "creator" | "franchise"; slug: string }> = [];
    for (const g of results.games) if (g.slug) items.push({ kind: "game", slug: g.slug });
    for (const c of results.companies) items.push({ kind: "company", slug: c.slug });
    for (const c of results.creators) items.push({ kind: "creator", slug: c.slug });
    for (const f of results.franchises) items.push({ kind: "franchise", slug: f.slug });
    return items;
  }, [results]);

  // Reset highlight quand les résultats changent.
  useEffect(() => {
    setHighlightedIdx(-1);
  }, [flatItems.length]);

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

  // Keyboard global : ↑↓ Enter Esc — agit tant que la modal est ouverte,
  // peu importe quel élément est focused dans la modal (input, item
  // hovered, etc.). `useRef` pour capturer la valeur live de
  // highlightedIdx / flatItems / handlers sans dépendre du closure
  // (qui se reformerait à chaque keydown et invaliderait l'event
  // listener).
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
        setHighlightedIdx((i) =>
          Math.min(i + 1, stateRef.current.flatItems.length - 1),
        );
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightedIdx((i) => Math.max(i - 1, -1));
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        const { highlightedIdx: idx, flatItems: items, navigateTo: nav, submitGlobalSearch: submit } =
          stateRef.current;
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

  const hasAnyResult = flatItems.length > 0;
  const showEmptyState = !isSearching;
  const showNoResults = isSearching && !isFetching && !hasAnyResult && queries[0]?.data;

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
          <kbd
            aria-hidden="true"
            className="shrink-0 rounded-md border border-bg-divider/60 bg-bg-chip px-1.5 py-0.5 font-medium font-mono text-[10px] text-text-muted"
          >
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
              listboxId={listboxId}
            />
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

interface GlobalSearchEmptyStateProps {
  recentSearches: Array<{ query: string }>;
  recentlyViewed: Array<{ slug: string; name: string; assets: components["schemas"]["Asset"][] }>;
  onPickQuery: (query: string) => void;
  onRemoveRecent: (query: string) => void;
  onNavigateGame: (slug: string) => void;
  listboxId: string;
}

function GlobalSearchEmptyState({
  recentSearches,
  recentlyViewed,
  onPickQuery,
  onRemoveRecent,
  onNavigateGame,
}: GlobalSearchEmptyStateProps) {
  const hasContent = recentSearches.length > 0 || recentlyViewed.length > 0;
  if (!hasContent) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-gradient-to-br from-accent-from/15 to-accent-to/15 ring-1 ring-accent-to/20">
          <Search size={20} className="text-accent-to" strokeWidth={2} aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <p className="font-medium text-sm text-text">Que cherches-tu ?</p>
          <p className="text-text-muted text-xs">
            Jeux, studios, créateurs ou franchises — tape au moins 2 caractères.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {recentSearches.length > 0 ? (
        <SectionWrapper title="Recherches récentes" icon={Clock}>
          {recentSearches.map((s) => (
            <div
              key={s.query}
              className="group/recent flex items-center gap-3 px-4 py-2 transition-colors hover:bg-bg-chip/80"
            >
              <button
                type="button"
                onClick={() => onPickQuery(s.query)}
                className="flex flex-1 items-center gap-3 text-left"
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-bg-chip/80 ring-1 ring-bg-divider/40">
                  <Clock size={12} className="text-text-dim" strokeWidth={2} aria-hidden="true" />
                </div>
                <span className="truncate text-sm text-text">{s.query}</span>
              </button>
              <button
                type="button"
                onClick={() => onRemoveRecent(s.query)}
                aria-label={`Supprimer la recherche « ${s.query} »`}
                className="shrink-0 rounded-md p-1 text-text-dim opacity-0 transition-opacity hover:bg-bg-chip-active hover:text-text group-hover/recent:opacity-100"
              >
                <X size={12} strokeWidth={2.5} aria-hidden="true" />
              </button>
            </div>
          ))}
        </SectionWrapper>
      ) : null}

      {recentlyViewed.length > 0 ? (
        <SectionWrapper title="Vus récemment" icon={Eye}>
          {recentlyViewed.slice(0, 5).map((g) => (
            <button
              key={g.slug}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onNavigateGame(g.slug);
              }}
              className="group/recent-viewed flex w-full items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-bg-chip/80"
            >
              <div className="h-10 w-7 shrink-0 overflow-hidden rounded shadow-sm ring-1 ring-bg-divider/40">
                <GameImage
                  slug={g.slug}
                  name={g.name}
                  assets={g.assets}
                  preferredType="LIBRARY"
                  aspectRatio="portrait"
                />
              </div>
              <p className="min-w-0 flex-1 truncate font-medium text-sm text-text">{g.name}</p>
              <ChevronRight
                size={14}
                strokeWidth={2}
                aria-hidden="true"
                className="shrink-0 text-text-dim opacity-0 transition-opacity group-hover/recent-viewed:opacity-100"
              />
            </button>
          ))}
        </SectionWrapper>
      ) : null}
    </div>
  );
}

interface GlobalSearchResultsProps {
  results: SearchResults;
  query: string;
  highlightedIdx: number;
  onHover: (idx: number) => void;
  onNavigate: (kind: string, slug: string) => void;
  listboxId: string;
}

function GlobalSearchResults({
  results,
  query,
  highlightedIdx,
  onHover,
  onNavigate,
  listboxId,
}: GlobalSearchResultsProps) {
  let cursor = 0;

  /** Generic renderSection : un item doit avoir au moins `slug?` + `name`.
   *  `slug?` (optionnel) au lieu de `slug` (requis) pour matcher
   *  GameListSerializer où le slug est techniquement nullable côté
   *  OpenAPI. Pour les autres types (Company/Creator/Franchise) le slug
   *  est requis donc compatible. */
  const renderSection = <T extends { slug?: string; name: string }>(
    title: string,
    icon: typeof Library,
    items: T[],
    kind: string,
    renderVisual?: (item: T) => ReactNode,
    renderMeta?: (item: T) => ReactNode,
  ) => {
    if (items.length === 0) return null;
    const baseCursor = cursor;
    cursor += items.length;
    return (
      <SectionWrapper title={title} icon={icon} count={items.length}>
        {items.map((item, i) => {
          const idx = baseCursor + i;
          const isHighlighted = idx === highlightedIdx;
          const slug = item.slug ?? "";
          return (
            <button
              key={`${kind}-${slug}`}
              type="button"
              role="option"
              aria-selected={isHighlighted}
              id={`${listboxId}-option-${idx}`}
              onMouseDown={(e) => {
                e.preventDefault();
                onNavigate(kind, slug);
              }}
              onMouseEnter={() => onHover(idx)}
              className={cn(
                "group/item flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors",
                isHighlighted && "bg-bg-chip/80",
              )}
            >
              {renderVisual ? renderVisual(item) : <InitialBadge name={item.name} kind={kind} />}
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-sm text-text">
                  {highlightMatch(item.name, query)}
                </p>
                {renderMeta ? renderMeta(item) : null}
              </div>
              <ChevronRight
                size={14}
                strokeWidth={2}
                aria-hidden="true"
                className={cn(
                  "shrink-0 transition-opacity",
                  isHighlighted
                    ? "text-accent-to opacity-100"
                    : "text-text-dim opacity-0 group-hover/item:opacity-100",
                )}
              />
            </button>
          );
        })}
      </SectionWrapper>
    );
  };

  return (
    <div>
      {renderSection(
        "Jeux",
        Gamepad2,
        results.games,
        "game",
        // Visuel : cover ratio 2:3 (= 600×900 source) en 64×96 px.
        // Plus grand que l'ancienne version 36×48 → meilleure lecture
        // de la cover quand on scanne les résultats.
        (game) => (
          <div className="h-24 w-16 shrink-0 overflow-hidden rounded-md shadow-sm ring-1 ring-bg-divider/40">
            <GameImage
              slug={game.slug ?? ""}
              name={game.name}
              assets={game.assets}
              preferredType="LIBRARY"
              aspectRatio="portrait"
            />
          </div>
        ),
        // Meta : année + libellé catégorie (Jeu / DLC / Extension / …)
        // séparés par un dot. Skip silencieusement si les 2 sont vides.
        (game) => {
          const year = game.first_release_year;
          const category = gameCategoryLabel(game.category);
          if (!year && !category) return null;
          return (
            <p className="mt-0.5 truncate text-text-dim text-xs">
              {year ? <span className="tabular-nums">{year}</span> : null}
              {year && category ? (
                <span className="mx-1.5 text-text-dim/60" aria-hidden="true">
                  ·
                </span>
              ) : null}
              {category ? <span>{category}</span> : null}
            </p>
          );
        },
      )}
      {renderSection("Studios", Library, results.companies, "company")}
      {renderSection("Créateurs", Film, results.creators, "creator")}
      {renderSection("Franchises", Users, results.franchises, "franchise")}
    </div>
  );
}

function GlobalSearchNoResults({ query }: { query: string }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-bg-chip/60 ring-1 ring-bg-divider/40">
        <TriangleAlert size={20} className="text-text-dim" strokeWidth={2} aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <p className="font-medium text-sm text-text">Aucun résultat</p>
        <p className="text-text-muted text-xs">
          Pour <span className="font-medium italic text-text">« {query} »</span> —
          essaie avec d'autres mots-clés.
        </p>
      </div>
    </div>
  );
}

interface SectionWrapperProps {
  title: string;
  icon: typeof Library;
  count?: number;
  children: ReactNode;
}

function SectionWrapper({ title, icon: Icon, count, children }: SectionWrapperProps) {
  return (
    <div className="border-bg-divider/40 border-b last:border-b-0">
      <div className="flex items-center gap-2 px-4 pt-3.5 pb-2">
        <Icon
          size={12}
          strokeWidth={2.25}
          aria-hidden="true"
          className="text-accent-to/70"
        />
        <h3 className="font-semibold text-[10px] text-text-muted uppercase tracking-[0.12em]">
          {title}
          {count != null ? (
            <span className="ml-1.5 font-normal text-text-dim tabular-nums">({count})</span>
          ) : null}
        </h3>
      </div>
      <div className="pb-1.5">{children}</div>
    </div>
  );
}

interface InitialBadgeProps {
  name: string;
  kind: string;
}

/** Petit badge initiale + gradient pour les items sans visuel propre
 *  (Studios sans logo, Créateurs sans avatar, Franchises). Couleur du
 *  gradient varie par kind pour un signal visuel discret du type
 *  d'entité ("ah ça c'est un studio, ça un créateur"). */
function InitialBadge({ name, kind }: InitialBadgeProps) {
  const initial = (name.match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase();
  // Couleurs sémantiques par type — restent dans la palette accent du DS.
  const gradient =
    kind === "company"
      ? "from-violet-500/80 to-indigo-600/80"
      : kind === "creator"
        ? "from-rose-500/80 to-orange-600/80"
        : kind === "franchise"
          ? "from-emerald-500/80 to-teal-600/80"
          : "from-accent-from to-accent-to";
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-gradient-to-br font-bold text-white text-xs ring-1 ring-white/10",
        gradient,
      )}
    >
      {initial}
    </div>
  );
}

function KbdHint({ keys, label }: { keys: string[]; label: string }) {
  return (
    <span className="flex items-center gap-1">
      {keys.map((k) => (
        <kbd
          key={k}
          className="inline-flex h-4 min-w-4 items-center justify-center rounded-sm border border-bg-divider/60 bg-bg-chip px-1 font-medium font-mono text-[9px] text-text-muted"
        >
          {k}
        </kbd>
      ))}
      <span className="text-text-dim">{label}</span>
    </span>
  );
}
