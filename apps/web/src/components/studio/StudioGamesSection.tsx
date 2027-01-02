import { pluralize } from "@gamestackr/utils";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { api } from "@/api/queries";
import type { BrowseViewMode } from "@/components/browse/ViewModeToggle";
import { GameResultsSkeleton } from "@/components/GameResults";
import { RetryNotice } from "@/components/LoadMore";
import { studioGamesDecadesKey } from "@/lib/storageKeys";
import { useDisplayPrefsStore } from "@/prefs/store";
import { StudioGamesDecadeBlock, StudioGamesList } from "./StudioGamesDecadeBlock";
import { StudioGamesToolbar, sortToOrdering } from "./StudioGamesToolbar";

type Role = "DEVELOPER" | "PUBLISHER";
type Decade = { decade: number; count: number };

interface StudioGamesSectionProps {
  slug: string;
  developedCount: number;
  publishedCount: number;
}

function StudioGamesHeading({
  developedCount,
  publishedCount,
  selected,
  onChange,
}: Omit<StudioGamesSectionProps, "slug"> & { selected: Role; onChange: (value: Role) => void }) {
  if (!developedCount || !publishedCount) {
    const count = developedCount || publishedCount;
    return (
      <h2 className="h-display-lg">
        {pluralize(count, "Jeu", "Jeux")} {pluralize(count, developedCount ? "développé" : "édité")}
        {count > 1 && <span className="text-meta ml-2 font-sans font-normal"> {count}</span>}
      </h2>
    );
  }
  const roles = [
    { value: "DEVELOPER", label: pluralize(developedCount, "Développé"), count: developedCount },
    { value: "PUBLISHER", label: pluralize(publishedCount, "Édité"), count: publishedCount },
  ] as const;
  return (
    <div>
      <h2 className="sr-only">Jeux du studio</h2>
      <fieldset className="flex flex-wrap gap-x-5 sm:gap-x-8">
        <legend className="sr-only">Rôle du studio</legend>
        {roles.map(({ value, label, count }) => (
          <button
            key={value}
            type="button"
            aria-pressed={selected === value}
            className="nav-indicator flex min-h-11 items-center gap-2 pb-2 text-text-muted transition-colors hover:text-text aria-pressed:text-text aria-pressed:after:scale-100"
            onClick={() => onChange(value)}
          >
            <span className="h-display-lg">{label}</span>
            <span className="text-sm text-text-muted tabular-nums">{count}</span>
          </button>
        ))}
      </fieldset>
    </div>
  );
}

/** Le retour depuis un jeu retrouve la sélection sans ajouter une entrée par frappe. */
function useStudioFilters(single: boolean) {
  const [params, setParams] = useSearchParams();
  // Deux gestes rapides peuvent précéder le rendu de la première navigation.
  // Construire alors la seconde adresse à partir du dernier choix demandé.
  const pending = useRef(params);
  useEffect(() => {
    pending.current = params;
  }, [params]);
  const update = useCallback(
    (changes: Partial<Record<"role" | "sort" | "decade" | "search", string | null>>) => {
      const next = new URLSearchParams(pending.current);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      if (next.toString() !== pending.current.toString()) {
        pending.current = next;
        setParams(next, { replace: true, preventScrollReset: true });
      }
    },
    [setParams],
  );

  const search = single ? "" : (params.get("search") ?? "").trim();
  const [input, setInput] = useState(search);
  useEffect(() => {
    if (single || search === input.trim()) return;
    const timer = setTimeout(() => update({ search: input.trim() }), 250);
    return () => clearTimeout(timer);
  }, [input, search, single, update]);

  const ordering = params.get("sort");
  return {
    input,
    setInput,
    search,
    update,
    publisher: params.get("role") === "publisher",
    sort: ordering === "oldest" || ordering === "alpha" ? ordering : "recent",
    decade: Number(params.get("decade")),
  } as const;
}

/** Une seule liste active. Le tri, la vue et la recherche restent communs aux deux rôles. */
export function StudioGamesSection({
  slug,
  developedCount,
  publishedCount,
}: StudioGamesSectionProps) {
  const single = Math.max(developedCount, publishedCount) <= 1;
  const { input, setInput, search, update, publisher, sort, decade } = useStudioFilters(single);
  const role = developedCount && (!publishedCount || !publisher) ? "DEVELOPER" : "PUBLISHER";
  const totalCount = role === "DEVELOPER" ? developedCount : publishedCount;
  const viewMode = useDisplayPrefsStore((s) => s.studioGamesViewMode);
  const setViewMode = useDisplayPrefsStore((s) => s.setStudioGamesViewMode);
  const { data, isError, refetch } = api.useCompanyGamesDecades(totalCount > 1 ? slug : undefined);
  const decades = useMemo(() => {
    const direction = sort === "oldest" ? 1 : -1;
    return (data ?? [])
      .filter((d) => d.role === role)
      .sort((a, b) => direction * (a.decade - b.decade));
  }, [data, role, sort]);

  if (!totalCount) return null;
  const selected = decades.length > 1 ? decades.find((d) => d.decade === decade) : undefined;
  // L'index des décennies ne compte pas les titres sans année. La liste
  // globale les inclut et sait aussi trier les titres de A à Z entre périodes.
  const datedCount = decades.reduce((sum, d) => sum + d.count, 0);
  const grouped =
    !search &&
    decades.length > 1 &&
    (Boolean(selected) || (sort !== "alpha" && datedCount === totalCount));
  const listProps = {
    slug,
    viewMode,
    ordering: sortToOrdering(sort),
    search,
    studioRole: role,
  } as const;

  return (
    <section className="space-y-4">
      <StudioGamesToolbar
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        sort={sort}
        onSortChange={(value) => update({ sort: value === "recent" ? null : value })}
        search={input}
        onSearchChange={setInput}
        decadeFilter={selected?.decade ?? null}
        onDecadeFilterChange={(value) => update({ decade: value?.toString() ?? null })}
        availableDecades={decades}
        single={single}
      >
        <StudioGamesHeading
          developedCount={developedCount}
          publishedCount={publishedCount}
          selected={role}
          onChange={(value) => {
            if (value !== role) {
              update({ role: value === "PUBLISHER" ? "publisher" : null, decade: null });
            }
          }}
        />
      </StudioGamesToolbar>

      {totalCount > 1 && !data ? (
        isError ? (
          <RetryNotice message="Impossible de charger les jeux du studio." onRetry={refetch} />
        ) : (
          <GameResultsSkeleton
            label="Chargement des jeux du studio"
            viewMode={viewMode}
            count={totalCount}
          />
        )
      ) : grouped ? (
        <StudioDecades key={role} {...listProps} decades={decades} selected={selected} />
      ) : (
        <StudioGamesList
          key={role}
          {...listProps}
          decade={selected?.decade}
          count={selected?.count ?? totalCount}
        />
      )}
    </section>
  );
}

function loadDecadeState(key: string): Record<number, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) ?? {}) : {};
  } catch {
    return {};
  }
}

/** Le changement de rôle remonte les panneaux avec leurs propres préférences. */
function StudioDecades({
  slug,
  studioRole,
  decades,
  selected,
  ordering,
  viewMode,
}: {
  slug: string;
  studioRole: Role;
  decades: Decade[];
  selected?: Decade;
  ordering: string;
  viewMode: BrowseViewMode;
}) {
  const openKey = studioGamesDecadesKey(slug, studioRole);
  const [openMap, setOpenMap] = useState(() => loadDecadeState(openKey));
  useEffect(() => {
    try {
      window.localStorage.setItem(openKey, JSON.stringify(openMap));
    } catch {
      // Si le navigateur refuse l’écriture, les panneaux restent utilisables en mémoire.
    }
  }, [openMap, openKey]);

  const filtered = Boolean(selected);
  const [filteredOpen, setFilteredOpen] = useState<Record<number, boolean>>({});
  useEffect(() => {
    if (selected) setFilteredOpen({});
  }, [selected]);

  const [open, update] = filtered ? [filteredOpen, setFilteredOpen] : [openMap, setOpenMap];
  return (
    <div className="divide-y divide-bg-divider border-y border-bg-divider">
      {(selected ? [selected] : decades).map(({ decade, count }, i) => {
        const isOpen = open[decade] ?? (filtered || i === 0);
        return (
          <StudioGamesDecadeBlock
            key={decade}
            slug={slug}
            role={studioRole}
            decade={decade}
            count={count}
            ordering={ordering}
            search=""
            viewMode={viewMode}
            isOpen={isOpen}
            onToggle={() => update((prev) => ({ ...prev, [decade]: !isOpen }))}
          />
        );
      })}
    </div>
  );
}
