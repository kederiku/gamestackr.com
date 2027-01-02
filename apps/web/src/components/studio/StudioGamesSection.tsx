import { useDebounced } from "@gamestackr/api-client";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/api/queries";
import { GameResultsSkeleton } from "@/components/GameResults";
import { RetryNotice } from "@/components/LoadMore";
import { Skeleton } from "@/components/Skeleton";
import { studioGamesDecadesKey } from "@/lib/storageKeys";
import { useDisplayPrefsStore } from "@/prefs/store";
import { StudioGamesDecadeBlock, StudioGamesList } from "./StudioGamesDecadeBlock";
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

/** Clé localStorage du state des décennies par slug+role (workflow différent
 *  par studio) — centralisée dans `lib/storageKeys`. Le view-mode (global,
 *  toutes fiches studios) vit dans `useDisplayPrefsStore`. */
const decadeStateKey = (slug: string, role: Role) => studioGamesDecadesKey(slug, role);

function loadDecadeState(key: string): Record<number, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) ?? {}) : {};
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
 *   les jeux édités. Première décennie du tri
 *   ouverte par défaut, résultats filtrés ouverts à chaque recherche.
 * STRUCTURE :
 *   - Header h2 "Développés par X" / "Édités par X" + count
 *   - `StudioGamesToolbar` (sort + recherche debouncée + view-mode + chips)
 *   - Liste de `StudioGamesDecadeBlock` (chaque block fetch lazy)
 *   - viewMode (global) : `useDisplayPrefsStore` ; openMap (par slug+role) :
 *     localStorage
 * DEPS :
 *   - `api.useCompanyGamesDecades(slug)` (TanStack Query — counts par décennie)
 *   - `useDebounced` (api-client)
 *   - Sous-composants : `StudioGamesToolbar`, `StudioGamesDecadeBlock`
 */
export function StudioGamesSection({ slug, role, title, totalCount }: StudioGamesSectionProps) {
  const [sort, setSort] = useState<StudioGamesSort>("recent");
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounced(searchInput.trim(), 250);
  const [decadeFilter, setDecadeFilter] = useState<number | null>(null);
  // View-mode global (toutes fiches studios) — store prefs persistant,
  // selectors ciblés.
  const viewMode = useDisplayPrefsStore((s) => s.studioGamesViewMode);
  const setViewMode = useDisplayPrefsStore((s) => s.setStudioGamesViewMode);
  const openKey = decadeStateKey(slug, role);
  const [openMap, setOpenMap] = useState<Record<number, boolean>>(() => loadDecadeState(openKey));

  // Persiste openMap (par slug+role) à chaque change.
  useEffect(() => {
    try {
      window.localStorage.setItem(openKey, JSON.stringify(openMap));
    } catch {
      // Si le navigateur refuse l’écriture, les panneaux restent utilisables en mémoire.
    }
  }, [openMap, openKey]);

  const { data: decadesData, isError, refetch } = api.useCompanyGamesDecades(slug);

  // L’ordre des blocs et des filtres suit celui des jeux. Seuls les choix
  // explicites sont mémorisés, la première décennie s’ouvre par défaut.
  const availableDecades = useMemo(() => {
    const filtered = (decadesData ?? []).filter((d) => d.role === role);
    const direction = sort === "oldest" ? 1 : -1;
    return filtered.sort((a, b) => direction * (a.decade - b.decade));
  }, [decadesData, role, sort]);
  const firstDecade = availableDecades[0]?.decade;

  // Une actualisation du catalogue peut faire disparaître la décennie sélectionnée.
  const selected = availableDecades.find((d) => d.decade === decadeFilter);
  const decadesToShow = selected ? [selected] : availableDecades;

  // Les résultats filtrés s’ouvrent par défaut. Les replier ne modifie pas
  // la préférence mémorisée pour la liste complète.
  const filtered = search !== "" || Boolean(selected);
  const [filteredOpen, setFilteredOpen] = useState<Record<number, boolean>>({});
  useEffect(() => {
    if (search || selected) setFilteredOpen({});
  }, [search, selected]);

  const isDecadeOpen = (decade: number) =>
    filtered ? (filteredOpen[decade] ?? true) : (openMap[decade] ?? decade === firstDecade);

  const toggleDecade = (decade: number) => {
    const update = filtered ? setFilteredOpen : setOpenMap;
    update((prev) => ({
      ...prev,
      [decade]: !(prev[decade] ?? (filtered || decade === firstDecade)),
    }));
  };

  // Empty state quand le studio n'a aucun jeu pour ce rôle.
  if (totalCount === 0) return null;

  const listProps = { slug, viewMode, ordering: sortToOrdering(sort), search };

  return (
    <section>
      <header className="mb-4">
        <h2 className="h-display-lg">
          {title} <span className="text-meta ml-1.5 font-sans font-normal">({totalCount})</span>
        </h2>
      </header>

      {!decadesData ? (
        isError ? (
          <RetryNotice message="Impossible de charger les jeux du studio." onRetry={refetch} />
        ) : (
          <div className="space-y-3">
            <div className="flex flex-col justify-between gap-3 md:flex-row">
              <Skeleton className="h-11 w-full max-w-sm rounded-button" />
              <Skeleton className="h-11 w-full max-w-sm rounded-button" />
            </div>
            <div className="rounded-card border border-bg-divider bg-bg-elevated">
              <Skeleton className="h-12 w-full rounded-card sm:h-14" />
              <div className="border-bg-divider border-t p-3 sm:p-5">
                <GameResultsSkeleton
                  label="Chargement des jeux du studio"
                  viewMode={viewMode}
                  count={Math.min(totalCount, 2)}
                />
              </div>
            </div>
          </div>
        )
      ) : (
        <div className="space-y-3">
          <StudioGamesToolbar
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            sort={sort}
            onSortChange={setSort}
            search={searchInput}
            onSearchChange={setSearchInput}
            decadeFilter={selected?.decade ?? null}
            onDecadeFilterChange={setDecadeFilter}
            availableDecades={availableDecades}
          />
          {/* Les jeux sans année de sortie ne figurent pas dans l’index par décennie. */}
          {availableDecades.length === 0 && (
            <StudioGamesList {...listProps} studioRole={role} count={totalCount} />
          )}
          {decadesToShow.map((d) => (
            <StudioGamesDecadeBlock
              key={d.decade}
              {...listProps}
              role={role}
              decade={d.decade}
              count={d.count}
              isOpen={isDecadeOpen(d.decade)}
              onToggle={() => toggleDecade(d.decade)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
