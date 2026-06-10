import type { components } from "@gamestackr/api-types";
import { pluralize } from "@gamestackr/utils";
import { ChevronLeft, PackageOpen, Trash } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { api } from "@/api/queries";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { HistoryListSkeleton } from "@/components/profile/HistoryListSkeleton";
import { HistoryRow } from "@/components/profile/HistoryRow";
import { cn } from "@/lib/cn";
import { pageMeta } from "@/lib/routeMeta";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { useInfiniteScroll } from "@/lib/useInfiniteScroll";

type WatchSession = components["schemas"]["WatchSession"];

type Tab = "in-progress" | "completed" | "all";

const TABS: { id: Tab; label: string; completed: boolean | undefined }[] = [
  { id: "in-progress", label: "En cours", completed: false },
  { id: "completed", label: "Terminées", completed: true },
  { id: "all", label: "Toutes", completed: undefined },
];

/**
 * Page `/profile/history` — historique complet des sessions de visionnage.
 *
 * WHY : la section « Continue à regarder » sur la home est volontairement
 *   capée à 10 playlists (dédoublonnée). Ici on offre la vue exhaustive
 *   paginée avec filtres par état. Sert aussi de point d'entrée pour les
 *   actions globales (purger l'historique — cf. item #15 prévu).
 * STRUCTURE :
 *   - Header : retour profil + titre + (futur) bouton « Effacer tout »
 *   - Tabs filter (En cours / Terminées / Toutes)
 *   - Liste paginée infinie (useWatchSessionsHistory + sentinel scroll)
 *   - Card par session : `HistoryRow` (components/profile/) — thumbnail +
 *     meta + actions kebab (reset / remove), mutations portées par la card
 * DEPS : `useWatchSessionsHistory` (TanStack infinite), `useInfiniteScroll`,
 *   `HistoryRow` / `HistoryListSkeleton` (components/profile/).
 */
/** Page perso (derrière `_protected`) → noindex, follow. */
export function meta() {
  return pageMeta({
    title: "Mon historique",
    description: "Historique de tes sessions de visionnage Gamestackr.",
    noindex: true,
  });
}

export default function ProfileHistoryRoute() {
  const [tab, setTab] = useState<Tab>("in-progress");
  const completed = TABS.find((t) => t.id === tab)?.completed;
  const tablistRef = useRef<HTMLDivElement>(null);

  // Roving tabIndex (WAI-ARIA Tabs) : ←/→ déplacent le focus + activent le tab
  // adjacent (avec wrap). Calque GameSectionNav — seul le tab actif est dans le
  // flux Tab (tabIndex=0), les autres à -1.
  const onTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const i = TABS.findIndex((t) => t.id === tab);
    const next =
      e.key === "ArrowRight" ? (i + 1) % TABS.length : (i - 1 + TABS.length) % TABS.length;
    const target = TABS[next];
    if (!target) return;
    setTab(target.id);
    const btn = tablistRef.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[next];
    btn?.focus();
  };

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, isError } =
    api.useWatchSessionsHistory({ completed, enabled: true });

  const sessions = useMemo<WatchSession[]>(
    () => data?.pages.flatMap((p) => p.results) ?? [],
    [data],
  );
  const total = data?.pages[0]?.count ?? 0;

  const loadMore = () => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  };
  const sentinelRef = useInfiniteScroll(loadMore, {
    enabled: hasNextPage && !isFetchingNextPage,
  });

  // État de la modale de confirmation « Effacer tout ». La mutation elle-même
  // est dans `useClearAllWatchSessions` (clear cache + `removeQueries`).
  const [clearOpen, setClearOpen] = useState(false);
  const clearMutation = api.useClearAllWatchSessions();

  return (
    <div className="mx-auto max-w-3xl px-4 pt-6 pb-12 sm:px-6 lg:px-8">
      <Link
        to="/profile"
        className="mb-5 inline-flex h-9 items-center gap-1 rounded-pill border border-white/[0.06] bg-white/[0.03] px-3 font-medium text-[13px] text-text-muted transition-[border-color,background-color,color] hover:border-white/10 hover:bg-white/[0.06] hover:text-text"
      >
        <ChevronLeft size={15} strokeWidth={2} aria-hidden="true" />
        <span>Retour au profil</span>
      </Link>

      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-bold text-2xl text-text sm:text-3xl">Mon historique</h1>
          <p className="mt-1 text-sm text-text-muted">
            {total > 0
              ? `${total} ${pluralize(total, "session")} de visionnage`
              : "Aucune session de visionnage pour l'instant."}
          </p>
        </div>
        {/* « Effacer tout » — disabled tant qu'on n'a rien à effacer pour
         *  éviter un POST inutile (et l'apparition d'une modale absurde). */}
        <button
          type="button"
          onClick={() => setClearOpen(true)}
          disabled={total === 0 || clearMutation.isPending}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-pill border border-red-500/30 bg-red-500/[0.08] px-3 font-medium text-[13px] text-red-300 transition-[border-color,background-color,color] hover:border-red-500/50 hover:bg-red-500/15 hover:text-red-200 disabled:opacity-50 disabled:hover:border-red-500/30 disabled:hover:bg-red-500/[0.08] disabled:hover:text-red-300"
        >
          <Trash size={14} strokeWidth={2} aria-hidden="true" />
          <span>Effacer tout</span>
        </button>
      </header>

      {clearOpen ? (
        <ConfirmDialog
          destructive
          title="Effacer tout l'historique ?"
          description={
            <>
              {total} {pluralize(total, "session")} de visionnage{" "}
              {pluralize(total, "sera", "seront")} définitivement {pluralize(total, "supprimée")}.
              Cette action est <strong className="text-text">irréversible</strong>.
            </>
          }
          confirmLabel="Effacer tout"
          isPending={clearMutation.isPending}
          onCancel={() => setClearOpen(false)}
          onConfirm={() =>
            clearMutation.mutate(undefined, {
              onSuccess: () => {
                // Best-effort : on purge aussi le localStorage anonyme au cas où
                // (un user qui a un peu d'historique pré-login s'attend à un
                // vrai clean slate après confirmation).
                try {
                  window.localStorage.removeItem(STORAGE_KEYS.continueWatching);
                } catch {
                  // mode privé / quota / storage désactivé — non bloquant.
                }
                setClearOpen(false);
              },
            })
          }
        />
      ) : null}

      {/* Tabs filter — pattern WAI-ARIA Tabs : roving tabIndex + ←/→ (focus
       *  visible + clavier). Calque GameSectionNav. */}
      <div
        ref={tablistRef}
        role="tablist"
        aria-label="Filtrer l'historique par état"
        className="mb-6 flex gap-2 border-white/[0.05] border-b"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={onTabKeyDown}
            className={cn(
              "-mb-px relative px-4 py-2.5 font-medium text-sm transition-colors",
              tab === t.id ? "text-text" : "text-text-muted hover:text-text",
            )}
          >
            {t.label}
            {tab === t.id ? (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-accent-from to-accent-to"
              />
            ) : null}
          </button>
        ))}
      </div>

      {isLoading ? (
        <HistoryListSkeleton />
      ) : isError ? (
        <EmptyState
          icon={PackageOpen}
          title="Chargement impossible"
          description="On n'a pas pu récupérer ton historique. Réessaie dans un instant."
        />
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={PackageOpen}
          title="Rien à afficher"
          description={
            tab === "in-progress"
              ? "Tu n'as pas de session en cours. Lance une vidéo pour commencer."
              : tab === "completed"
                ? "Tu n'as terminé aucune vidéo pour l'instant."
                : "Aucune session de visionnage."
          }
        />
      ) : (
        <>
          <ul className="space-y-3">
            {sessions.map((session) => (
              <HistoryRow key={session.id} session={session} />
            ))}
          </ul>
          {/* Sentinel + loader. `aria-live` annonce le chargement aux SR. */}
          <div
            ref={sentinelRef}
            role="status"
            aria-live="polite"
            aria-label="Chargement de plus de sessions"
            className="h-1"
          />
          {isFetchingNextPage ? (
            <div className="mt-6 flex justify-center">
              <LoadingSpinner size="sm" />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
