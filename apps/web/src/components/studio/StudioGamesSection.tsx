import { useDebounced } from "@gamestackr/api-client";
import { useEffect, useMemo, useState } from "react";
import { useCompanyGamesDecades } from "@/api/queries";
import type { BrowseViewMode } from "@/components/browse/ViewModeToggle";
import { STORAGE_KEYS, studioGamesDecadesKey } from "@/lib/storageKeys";
import { StudioGamesDecadeBlock } from "./StudioGamesDecadeBlock";
import { type StudioGamesSort, StudioGamesToolbar, sortToOrdering } from "./StudioGamesToolbar";

type Role = "DEVELOPER" | "PUBLISHER";

interface StudioGamesSectionProps {
  /** Slug du studio (résolution backend + queryKey hooks). */
  slug: string;
  role: Role;
  /** Titre de la section : "Développés par X" / "Édités par X". */
  title: string;
  /** Total servi par l'annotation backend (developed_count /
   *  published_count sur CompanyDetail) — affiché dans le header H2 même
   *  avant fetch des décennies. */
  totalCount: number;
}

/** Clés localStorage. View-mode global (toutes fiches studios), state
 *  des décennies par slug+role (workflow différent par studio). Clés
 *  centralisées dans `lib/storageKeys` (désormais préfixées `gamestackr.`). */
const VIEW_MODE_KEY = STORAGE_KEYS.studioGamesViewMode;
const decadeStateKey = (slug: string, role: Role) => studioGamesDecadesKey(slug, role);

function loadViewMode(): BrowseViewMode {
  if (typeof window === "undefined") return "grid";
  const stored = window.localStorage.getItem(VIEW_MODE_KEY);
  return stored === "list" ? "list" : "grid";
}

function loadDecadeState(key: string): Record<number, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/**
 * Section orchestrateur des jeux d'un studio — par rôle (DEVELOPER / PUBLISHER).
 *
 * WHY : agrège la toolbar (sort + recherche + view-mode + chips décennies)
 *   et la liste de `StudioGamesDecadeBlock`. Une fiche studio peut avoir
 *   2 instances de cette section : une pour les jeux développés, une pour
 *   les jeux édités. Logique d'ouverture intelligente : décennie la plus
 *   récente ouverte par défaut, search/filter forcent toutes à s'ouvrir.
 * STRUCTURE :
 *   - Header h2 "Développés par X" / "Édités par X" + count
 *   - `StudioGamesToolbar` (sort + recherche debouncée + view-mode + chips)
 *   - Liste de `StudioGamesDecadeBlock` (chaque block fetch lazy)
 *   - localStorage : viewMode (global), openMap (par slug+role)
 * DEPS :
 *   - `useCompanyGamesDecades(slug)` (TanStack Query — counts par décennie)
 *   - `useDebounced` (api-client)
 *   - Sous-composants : `StudioGamesToolbar`, `StudioGamesDecadeBlock`
 */
export function StudioGamesSection({ slug, role, title, totalCount }: StudioGamesSectionProps) {
  const [sort, setSort] = useState<StudioGamesSort>("recent");
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounced(searchInput, 250);
  const [decadeFilter, setDecadeFilter] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<BrowseViewMode>(loadViewMode);
  const openKey = decadeStateKey(slug, role);
  const [openMap, setOpenMap] = useState<Record<number, boolean>>(() => loadDecadeState(openKey));

  // Persiste view mode (global) + openMap (par slug+role) à chaque change.
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(VIEW_MODE_KEY, viewMode);
    }
  }, [viewMode]);
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(openKey, JSON.stringify(openMap));
    }
  }, [openMap, openKey]);

  const { data: decadesData } = useCompanyGamesDecades(slug);

  // Filtre les décennies pour le rôle courant + dédoublonne (1 entrée
  // par décennie). Trié desc (récent d'abord). availableDecades pilote
  // les chips + les blocks rendus.
  const availableDecades = useMemo(() => {
    const filtered = (decadesData ?? []).filter((d) => d.role === role);
    return filtered.sort((a, b) => b.decade - a.decade);
  }, [decadesData, role]);

  // Ouverture par défaut : la décennie la plus récente, si pas encore
  // d'état utilisateur stocké pour cette décennie spécifique.
  useEffect(() => {
    if (availableDecades.length === 0) return;
    const latest = availableDecades[0]?.decade;
    if (latest !== undefined && openMap[latest] === undefined) {
      setOpenMap((prev) => ({ ...prev, [latest]: true }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [availableDecades.length, openMap, availableDecades[0]?.decade]);

  // Si search ou decadeFilter actif, force toutes les décennies à s'ouvrir
  // (sinon l'utilisateur ne verrait pas les matches/résultats).
  const computedOpenMap = useMemo(() => {
    if (search.trim() || decadeFilter !== null) {
      return Object.fromEntries(availableDecades.map((d) => [d.decade, true]));
    }
    return openMap;
  }, [search, decadeFilter, availableDecades, openMap]);

  // Si decadeFilter actif, on n'affiche que cette décennie. Sinon, toutes.
  const decadesToShow = useMemo(() => {
    if (decadeFilter !== null) {
      return availableDecades.filter((d) => d.decade === decadeFilter);
    }
    return availableDecades;
  }, [availableDecades, decadeFilter]);

  const toggleDecade = (decade: number) => {
    setOpenMap((prev) => ({ ...prev, [decade]: !prev[decade] }));
  };

  // Empty state quand le studio n'a aucun jeu pour ce rôle.
  if (totalCount === 0) return null;

  return (
    <section>
      <header className="mb-4">
        <h2 className="font-display font-semibold text-text text-[22px] -tracking-[0.02em] sm:text-[24px]">
          {title}{" "}
          <span className="ml-1.5 font-mono font-normal text-[13px] text-text-dim tabular-nums tracking-normal">
            ({totalCount})
          </span>
        </h2>
      </header>

      <div className="mb-4">
        <StudioGamesToolbar
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          sort={sort}
          onSortChange={setSort}
          search={searchInput}
          onSearchChange={setSearchInput}
          decadeFilter={decadeFilter}
          onDecadeFilterChange={setDecadeFilter}
          availableDecades={availableDecades}
        />
      </div>

      <div className="space-y-3">
        {decadesToShow.map((d) => (
          <StudioGamesDecadeBlock
            key={d.decade}
            slug={slug}
            role={role}
            decade={d.decade}
            count={d.count}
            ordering={sortToOrdering(sort)}
            search={search}
            isOpen={Boolean(computedOpenMap[d.decade])}
            onToggle={() => toggleDecade(d.decade)}
            viewMode={viewMode}
          />
        ))}
      </div>
    </section>
  );
}
