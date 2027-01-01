import type { components } from "@gamestackr/api-types";
import { pluralize } from "@gamestackr/utils";
import { PackageOpen, Trash } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { api } from "@/api/queries";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { HistoryListSkeleton } from "@/components/profile/HistoryListSkeleton";
import { HistoryRow } from "@/components/profile/HistoryRow";
import { ProfileBackLink } from "@/components/profile/ProfileBackLink";
import { cn } from "@/lib/cn";
import { pageMeta } from "@/lib/routeMeta";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { useInfiniteScroll } from "@/lib/useInfiniteScroll";
import { removePersistedList } from "@/lib/usePersistedList";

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
 *   - Header : retour profil + titre + bouton « Effacer tout »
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
    <div className="page-shell max-w-5xl pt-4 pb-14 sm:pt-6">
      <ProfileBackLink />

      <header className="mb-4 flex items-center justify-between gap-2 sm:mb-6">
        <div>
          <h1 className="h-display-xl">Mon historique</h1>
          <p className="mt-1 text-sm text-text-muted">
            {isLoading || isError
              ? null
              : total > 0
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
          className="action-secondary shrink-0 bg-transparent text-status-error max-sm:size-11 max-sm:p-0"
          title="Effacer tout"
        >
          <Trash size={14} strokeWidth={2} aria-hidden="true" />
          <span className="max-sm:sr-only">Effacer tout</span>
        </button>
      </header>

      {clearOpen ? (
        <ConfirmDialog
          destructive
          title="Effacer tout l'historique ?"
          description={
            <>
              Toutes les sessions de visionnage, en cours et terminées, seront supprimées. Cette
              action est <strong className="text-text">irréversible</strong>.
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
                removePersistedList(STORAGE_KEYS.continueWatching);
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
        className="mb-2 flex border-bg-divider border-b sm:gap-5"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`history-${t.id}`}
            aria-controls="history-sessions"
            aria-selected={tab === t.id}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={onTabKeyDown}
            className={cn(
              "-mb-px relative min-h-12 flex-1 px-2 font-semibold text-sm transition-colors sm:flex-none",
              tab === t.id ? "text-accent" : "text-text-muted hover:text-text",
            )}
          >
            {t.label}
            {tab === t.id ? (
              <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-accent" />
            ) : null}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="history-sessions" aria-labelledby={`history-${tab}`}>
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
            <ul className="divide-y divide-bg-divider">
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
    </div>
  );
}
