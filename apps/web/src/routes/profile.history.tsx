import { pluralize } from "@gamestackr/utils";
import { History, Trash } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { api } from "@/api/queries";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { LoadMore, RetryNotice } from "@/components/LoadMore";
import { HistoryListSkeleton } from "@/components/profile/HistoryListSkeleton";
import { HistoryRow } from "@/components/profile/HistoryRow";
import { ProfileBackLink } from "@/components/profile/ProfileBackLink";
import { QueryError } from "@/components/QueryError";
import { cn } from "@/lib/cn";
import { pageMeta } from "@/lib/routeMeta";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { notify } from "@/lib/toast";
import { removePersistedList } from "@/lib/usePersistedList";

type Tab = "in-progress" | "completed" | "all";

const TABS: { id: Tab; label: string; completed: boolean | undefined }[] = [
  { id: "in-progress", label: "En cours", completed: false },
  { id: "completed", label: "Terminées", completed: true },
  { id: "all", label: "Toutes", completed: undefined },
];

const EMPTY = {
  "in-progress": {
    title: "Aucune vidéo en cours",
    description: "Quand tu interromps une vidéo, tu peux la reprendre ici.",
  },
  completed: {
    title: "Aucune vidéo terminée",
    description: "Les vidéos que tu regardes jusqu’au bout apparaissent ici.",
  },
  all: {
    title: "Ton historique est vide",
    description: "Lance un épisode depuis la fiche d’un jeu pour le retrouver ici.",
  },
};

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
    const i = TABS.findIndex((t) => t.id === tab);
    const next = {
      ArrowRight: (i + 1) % TABS.length,
      ArrowLeft: (i - 1 + TABS.length) % TABS.length,
      Home: 0,
      End: TABS.length - 1,
    }[e.key];
    if (next === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const target = TABS[next];
    if (!target) return;
    setTab(target.id);
    const btn = tablistRef.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[next];
    btn?.focus();
  };

  const history = api.useWatchSessionsHistory({ completed, enabled: true });
  const { data, isLoading } = history;
  const sessions = useMemo(() => data?.pages.flatMap((p) => p.results) ?? [], [data]);
  const total = data?.pages[0]?.count ?? 0;

  const failed = history.isError || history.isPaused;

  // État de la modale de confirmation « Effacer tout ». La mutation elle-même
  // est dans `useClearAllWatchSessions` (clear cache + `removeQueries`).
  const [clearOpen, setClearOpen] = useState(false);
  const clearMutation = api.useClearAllWatchSessions();

  // Après effacement le bouton d’origine disparaît. Attendre la fermeture
  // du dialogue avant de rendre le focus à l’onglet resté à l’écran.
  useEffect(() => {
    if (!clearOpen && clearMutation.isSuccess) {
      tablistRef.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus();
    }
  }, [clearOpen, clearMutation.isSuccess]);

  return (
    <div className="page-shell max-w-5xl pt-4 pb-14 sm:pt-6">
      <ProfileBackLink />

      <header className="mb-4 flex items-center justify-between gap-2 sm:mb-6">
        <div>
          <h1 className="h-display-xl">Mon historique</h1>
          {isLoading || total > 0 ? (
            <p role="status" className="mt-1 text-meta">
              {isLoading
                ? "Chargement de ton historique…"
                : `${total} ${pluralize(total, "session")} de visionnage`}
            </p>
          ) : null}
        </div>
        {total > 0 && (
          <button
            type="button"
            onClick={() => {
              clearMutation.reset();
              setClearOpen(true);
            }}
            disabled={clearMutation.isPending}
            className="action-secondary shrink-0 bg-transparent text-status-error max-sm:size-11 max-sm:p-0"
            title="Effacer tout"
          >
            <Trash size={14} strokeWidth={2} aria-hidden="true" />
            <span className="max-sm:sr-only">Effacer tout</span>
          </button>
        )}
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
                notify.success("Historique effacé.");
              },
            })
          }
        >
          {clearMutation.isError && (
            <p role="alert" className="text-sm text-status-error">
              Impossible d’effacer ton historique. Réessaie dans un instant.
            </p>
          )}
        </ConfirmDialog>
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
              "-mb-px nav-indicator min-h-12 flex-1 px-2 font-semibold text-sm transition-colors sm:flex-none",
              tab === t.id ? "text-accent" : "text-text-muted hover:text-text",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id="history-sessions"
        aria-labelledby={`history-${tab}`}
        aria-busy={isLoading}
      >
        {isLoading ? (
          <HistoryListSkeleton />
        ) : failed && !sessions.length ? (
          <QueryError title="Impossible de charger ton historique" onRetry={history.refetch} />
        ) : sessions.length === 0 ? (
          <EmptyState
            icon={History}
            {...EMPTY[tab]}
            action={
              <Link to="/browse" className="action-primary">
                Explorer le catalogue
              </Link>
            }
          />
        ) : (
          <>
            <ul className="divide-y divide-bg-divider">
              {sessions.map((session) => (
                <HistoryRow key={session.id} session={session} />
              ))}
            </ul>
            {failed && !history.isFetchNextPageError ? (
              <RetryNotice
                message="Impossible d’actualiser ton historique."
                onRetry={history.refetch}
              />
            ) : history.hasNextPage ? (
              <LoadMore
                items="sessions"
                loading={history.isFetching}
                failed={history.isFetchNextPageError}
                onLoadMore={() => history.fetchNextPage({ cancelRefetch: false })}
              />
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
