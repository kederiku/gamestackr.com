import type { components } from "@gamestackr/api-types";
import { colorFromString, formatDurationLong } from "@gamestackr/utils";
import {
  CheckCircle2,
  ChevronLeft,
  MoreVertical,
  PackageOpen,
  Play,
  RotateCcw,
  Trash,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { api } from "@/api/queries";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { EmptyState } from "@/components/EmptyState";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { Skeleton } from "@/components/Skeleton";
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
 *   - Card par session : thumbnail + meta + actions kebab (reset / remove)
 * DEPS : `useWatchSessionsHistory` (TanStack infinite), `useResetWatchSession`,
 *   `useDeleteWatchSession`, `useInfiniteScroll`.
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
              ? `${total} session${total > 1 ? "s" : ""} de visionnage`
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
              {total} session{total > 1 ? "s" : ""} de visionnage seron
              {total > 1 ? "t" : "a"} définitivement supprimée{total > 1 ? "s" : ""}. Cette action
              est <strong className="text-text">irréversible</strong>.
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

interface HistoryRowProps {
  session: WatchSession;
}

/** Card horizontale d'une session — thumbnail YouTube 160px + bloc texte + menu kebab. */
function HistoryRow({ session }: HistoryRowProps) {
  const reset = api.useResetWatchSession();
  const remove = api.useDeleteWatchSession();

  const progress = session.progress_seconds ?? 0;
  const safeProgress = Math.min(Math.max(progress, 0), session.duration_seconds);
  const progressRatio = session.duration_seconds > 0 ? safeProgress / session.duration_seconds : 0;
  const remainingSeconds = Math.max(session.duration_seconds - safeProgress, 0);
  const percent = Math.round(progressRatio * 100);

  const creatorGradient = session.creator_slug
    ? colorFromString(session.creator_slug)
    : { from: "#a855f7", to: "#ec4899" };
  const gradientStyle = `linear-gradient(135deg, ${creatorGradient.from}, ${creatorGradient.to})`;

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  return (
    <li className="group/row relative rounded-card border border-white/[0.05] bg-bg-card/70 transition-[border-color,background-color] hover:border-white/10 hover:bg-bg-card">
      <Link
        to={`/playlists/${session.playlist_id}/videos/${session.youtube_id}`}
        className="flex items-stretch gap-3 p-3 sm:gap-4 sm:p-4"
      >
        {/* Thumbnail 16/9 fixe à 160px (desktop) / 120px (mobile). */}
        <div className="relative aspect-video w-[120px] shrink-0 overflow-hidden rounded-md ring-1 ring-white/[0.06] sm:w-[160px]">
          <img
            src={session.video_thumbnail}
            alt={session.video_title}
            loading="lazy"
            className="size-full object-cover"
          />
          {session.completed ? (
            <span className="absolute right-1 bottom-1 grid size-5 place-items-center rounded-full bg-emerald-500 text-white">
              <CheckCircle2 size={12} strokeWidth={2.5} aria-hidden="true" />
            </span>
          ) : (
            <span className="absolute right-1 bottom-1 rounded-[4px] bg-black/75 px-1 py-px font-mono font-medium text-[10px] text-white tabular-nums backdrop-blur-md">
              {formatDurationLong(remainingSeconds)}
            </span>
          )}
          {/* Barre de progression pour les sessions en cours (>0 et non terminées). */}
          {!session.completed && progressRatio > 0 ? (
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-white/15"
            >
              <div
                className="h-full bg-gradient-to-r from-accent-from to-accent-to"
                style={{ width: `${percent}%` }}
              />
            </div>
          ) : null}
        </div>

        {/* Bloc texte */}
        <div className="min-w-0 flex-1">
          <div className="mb-1 inline-flex items-center gap-1.5 font-mono text-[10px] text-text-dim uppercase tracking-[0.1em]">
            <span className="text-accent-to">EP {String(session.ep_num).padStart(2, "0")}</span>
            <span aria-hidden="true" className="text-text-faint">
              ·
            </span>
            <span>{session.game_name}</span>
          </div>
          <p className="line-clamp-2 font-display font-semibold text-[14px] text-text -tracking-[0.005em] sm:text-[15px]">
            {session.video_title}
          </p>
          <div className="mt-2 inline-flex items-center gap-1.5 font-mono text-[11px] text-text-dim">
            {session.creator_avatar_url ? (
              <CreatorAvatar
                name={session.creator_name}
                avatarUrl={session.creator_avatar_url}
                size={16}
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex size-4 items-center justify-center rounded-full font-semibold text-[9px] text-white"
                style={{ background: gradientStyle }}
              >
                {session.creator_name.slice(0, 1).toUpperCase()}
              </span>
            )}
            <span>{session.creator_name}</span>
            <span aria-hidden="true" className="text-text-faint">
              ·
            </span>
            <span className="text-accent-to">{session.completed ? "Vue" : `${percent}%`}</span>
          </div>
        </div>

        {/* Icône play hover */}
        <div
          aria-hidden="true"
          className="hidden shrink-0 items-center pr-2 opacity-0 transition-opacity group-hover/row:opacity-100 sm:flex"
        >
          <Play size={20} fill="currentColor" strokeWidth={0} className="text-accent-to" />
        </div>
      </Link>

      {/* Menu kebab — absolute top-right, en dehors du Link pour ne pas être
       *  considéré comme un clic de nav (on stoppe la propagation côté
       *  handlers mais l'extraction simplifie). */}
      <div ref={menuRef} className="absolute top-2 right-2">
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setMenuOpen((v) => !v);
          }}
          aria-label={`Actions pour ${session.video_title}`}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          className={cn(
            "grid size-7 place-items-center rounded-full bg-bg-elevated/80 text-text-muted backdrop-blur-md transition-[opacity,color,background-color] hover:bg-bg-elevated hover:text-text focus-visible:opacity-100",
            menuOpen ? "opacity-100" : "opacity-0 group-hover/row:opacity-100",
          )}
        >
          <MoreVertical size={14} strokeWidth={2} aria-hidden="true" />
        </button>
        {menuOpen ? (
          <div
            role="menu"
            aria-label={`Actions pour ${session.video_title}`}
            className="absolute top-full right-0 mt-1 min-w-[200px] overflow-hidden rounded-card border border-white/[0.08] bg-bg-elevated shadow-xl"
          >
            <button
              type="button"
              role="menuitem"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setMenuOpen(false);
                reset.mutate(session.id);
              }}
              className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-[13px] text-text transition-colors hover:bg-white/[0.06]"
            >
              <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
              <span>Recommencer du début</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setMenuOpen(false);
                remove.mutate(session.id);
              }}
              className="flex w-full items-center gap-2 border-white/[0.04] border-t px-3 py-2.5 text-left text-[13px] text-text-muted transition-colors hover:bg-white/[0.06] hover:text-text"
            >
              <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
              <span>Retirer de l'historique</span>
            </button>
          </div>
        ) : null}
      </div>
    </li>
  );
}

function HistoryListSkeleton() {
  return (
    <ul aria-hidden="true" className="space-y-3">
      {[0, 1, 2, 3, 4].map((i) => (
        <li
          key={i}
          className="flex items-stretch gap-3 rounded-card border border-white/[0.05] bg-bg-card/70 p-3 sm:gap-4 sm:p-4"
        >
          <Skeleton className="aspect-video w-[120px] shrink-0 rounded-md sm:w-[160px]" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-3 w-40" />
          </div>
        </li>
      ))}
    </ul>
  );
}
