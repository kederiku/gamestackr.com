import { ChevronLeft, ChevronRight, MoreVertical, Play, RotateCcw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { Skeleton } from "@/components/Skeleton";
import { cn } from "@/lib/cn";
import { colorFromString } from "@/lib/colors";
import { CAROUSEL_SCROLL_AMOUNT } from "@/lib/dimensions";
import { formatDurationLong } from "@/lib/duration";
import { type ContinueWatchingEntry, useContinueWatching } from "@/lib/useContinueWatching";

/**
 * Section "Continue à regarder" de la home — désormais branchée sur le
 * tracker localStorage `useContinueWatching` (épisodes vraiment ouverts).
 *
 * WHY : signature Netflix/YouTube — reprendre ce que l'utilisateur a laissé
 *   en cours. Persistance côté client (pas de backend / pas de compte requis).
 *   Le snapshot stocké contient creator + thumbnail + EP + durée + progress,
 *   ce qui permet un rendu immédiat sans re-fetch côté API.
 * STRUCTURE :
 *   - Header row-style (titre + count)
 *   - Track horizontal scroll-snap + flèches prev/next (visibles au hover)
 *   - ContinueCard : thumb 16/9 + EP badge + time-left + play hover +
 *     progress bar + creator chip + bouton remove top-right au hover
 *   - 10 cards max (cap du store), section cachée si vide
 * DEPS : `useContinueWatching` (lib), `CreatorAvatar`, `formatDurationLong`,
 *   `colorFromString`, `CAROUSEL_SCROLL_AMOUNT`.
 */
export function ContinueWatching() {
  const { items, isLoading, remove, reset } = useContinueWatching();
  const navigate = useNavigate();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateArrows = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  // Recalcule l'état des flèches dès que la liste change (ex: remove qui
  // réduit la largeur de la track sous la viewport).
  // biome-ignore lint/correctness/useExhaustiveDependencies: dépend de items.length (recalcul après remove)
  useEffect(() => {
    updateArrows();
  }, [updateArrows, items.length]);

  const scrollBy = (offset: number) => {
    scrollRef.current?.scrollBy({ left: offset, behavior: "smooth" });
  };

  // Skeleton uniquement au tout premier fetch (cache vide) — évite le saut
  // visuel « section absente → section pleine » au login pour les users
  // connectés. Path local : `isLoading` toujours false (localStorage synchrone).
  if (isLoading && items.length === 0) return <ContinueWatchingSkeleton />;
  if (items.length === 0) return null;

  return (
    <section className="mb-14" aria-label="Continue à regarder">
      <header className="mb-4 px-4 sm:px-6 lg:px-8">
        <span className="mb-1.5 inline-block font-mono font-semibold text-[10px] text-accent-to uppercase tracking-[0.14em]">
          Reprends là où tu t'étais arrêté
        </span>
        <div className="flex items-baseline gap-3.5">
          <h2 className="-tracking-[0.02em] font-display font-semibold text-[22px] text-text">
            Continue à regarder
          </h2>
          <span className="font-medium font-mono text-[12px] text-text-dim tabular-nums">
            {items.length}
          </span>
        </div>
      </header>
      {/* group/cwrow : namespace dédié pour le hover des flèches — évite la
       *  collision avec les `group-hover/continue` internes aux cards. */}
      <div className="group/cwrow relative">
        <div
          ref={scrollRef}
          onScroll={updateArrows}
          className="no-scrollbar flex snap-x snap-proximity gap-4 overflow-x-auto scroll-px-4 px-4 py-1 [mask-image:linear-gradient(to_right,transparent_0,black_16px,black_calc(100%-16px),transparent_100%)] sm:scroll-px-6 sm:px-6 lg:scroll-px-8 lg:px-8"
        >
          {items.map((entry) => (
            <ContinueCard
              key={entry.youtubeId}
              entry={entry}
              onRemove={remove}
              onResetAndPlay={(yt) => {
                reset(yt);
                navigate(`/playlists/${entry.playlistId}/videos/${yt}`);
              }}
            />
          ))}
        </div>

        {/* Flèches au hover (desktop md+) — cohérent avec Carousel.tsx. */}
        <button
          type="button"
          onClick={() => scrollBy(-CAROUSEL_SCROLL_AMOUNT)}
          className={cn(
            "-translate-y-1/2 absolute top-1/2 left-2 hidden size-10 items-center justify-center rounded-full bg-bg-elevated/90 text-text shadow-lg transition-opacity md:flex",
            canScrollLeft
              ? "opacity-0 group-hover/cwrow:opacity-100 focus-visible:opacity-100"
              : "pointer-events-none opacity-0",
          )}
          aria-label="Précédent"
        >
          <ChevronLeft size={22} strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={() => scrollBy(CAROUSEL_SCROLL_AMOUNT)}
          className={cn(
            "-translate-y-1/2 absolute top-1/2 right-2 hidden size-10 items-center justify-center rounded-full bg-bg-elevated/90 text-text shadow-lg transition-opacity md:flex",
            canScrollRight
              ? "opacity-0 group-hover/cwrow:opacity-100 focus-visible:opacity-100"
              : "pointer-events-none opacity-0",
          )}
          aria-label="Suivant"
        >
          <ChevronRight size={22} strokeWidth={2} />
        </button>
      </div>
    </section>
  );
}

interface ContinueCardProps {
  entry: ContinueWatchingEntry;
  onRemove: (youtubeId: string) => void;
  /** Reset la progress puis navigue vers le lecteur — option « Recommencer
   *  du début » du menu kebab. La navigation est confiée au parent pour
   *  garder la card découplée de `useNavigate`. */
  onResetAndPlay: (youtubeId: string) => void;
}

/** Card individuelle "Continue à regarder" — thumb 16/9 + body 12px gap. */
function ContinueCard({ entry, onRemove, onResetAndPlay }: ContinueCardProps) {
  const {
    youtubeId,
    playlistId,
    videoThumbnail,
    videoDurationSeconds,
    epNum,
    progressSeconds,
    gameName,
    creatorName,
    creatorSlug,
    creatorAvatarUrl,
  } = entry;

  // Clamp progress entre 0 et la durée totale pour éviter les artefacts
  // visuels en cas de player qui dépasse légèrement la durée annoncée.
  const safeProgress = Math.min(Math.max(progressSeconds, 0), videoDurationSeconds);
  const progressRatio = videoDurationSeconds > 0 ? safeProgress / videoDurationSeconds : 0;
  const remainingSeconds = Math.max(videoDurationSeconds - safeProgress, 0);
  const percent = Math.round(progressRatio * 100);

  // Gradient déterministe du chip creator depuis le slug — un même creator
  // garde son gradient entre les sections (cohérent avec CreatorRow).
  const creatorGradient = creatorSlug
    ? colorFromString(creatorSlug)
    : { from: "#a855f7", to: "#ec4899" };
  const gradientStyle = `linear-gradient(135deg, ${creatorGradient.from}, ${creatorGradient.to})`;

  // État ouvert/fermé du menu kebab. Local à chaque card pour qu'on puisse
  // en ouvrir un sans fermer un autre (improbable mais robuste).
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Ferme le menu sur clic en dehors et sur ESC.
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

  /** Wrapper pour tout handler du menu : la card est un `<Link>` donc on
   *  bloque la nav par défaut. Le `stopPropagation` empêche aussi un éventuel
   *  parent (group hover) de réagir. */
  const stopAndDo = (cb: () => void) => (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setMenuOpen(false);
    cb();
  };

  return (
    <Link
      to={`/playlists/${playlistId}/videos/${youtubeId}`}
      className="group/continue block w-[320px] shrink-0 snap-start transition-transform duration-200 hover:-translate-y-0.5"
    >
      <div className="relative aspect-video overflow-hidden rounded-card bg-bg-card">
        <img
          src={videoThumbnail}
          alt={gameName}
          loading="lazy"
          className="size-full object-cover transition-transform duration-500 ease-[var(--ease-out)] group-hover/continue:scale-[1.05]"
        />
        {/* Vignette bottom pour lisibilité du time-left + progress bar */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.8),transparent_40%)]"
        />
        {/* EP badge top-left */}
        <span className="absolute top-2 left-2 rounded-[4px] bg-black/70 px-1.5 py-0.5 font-mono font-semibold text-[10px] text-white tracking-[0.06em] backdrop-blur-md">
          EP {String(epNum).padStart(2, "0")}
        </span>
        {/* Menu kebab top-right — visible au hover/focus. Ouvre un dropdown
         *  avec « Recommencer du début » et « Retirer de la liste ». Pattern
         *  Netflix : on garde le bouton remove accessible mais en l'enrichissant
         *  d'une action de reprise depuis 0. */}
        <div ref={menuRef} className="absolute top-2 right-2">
          <button
            type="button"
            onClick={stopAndDo(() => setMenuOpen((v) => !v))}
            aria-label={`Plus d'actions pour ${gameName}`}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className={cn(
              "grid size-7 place-items-center rounded-full bg-black/70 text-white backdrop-blur-md transition-opacity duration-150 hover:bg-black/90 focus-visible:opacity-100",
              menuOpen ? "opacity-100" : "opacity-0 group-hover/continue:opacity-100",
            )}
          >
            <MoreVertical size={14} strokeWidth={2.5} aria-hidden="true" />
          </button>
          {menuOpen ? (
            <div
              role="menu"
              aria-label={`Actions pour ${gameName}`}
              className="absolute top-full right-0 mt-1 min-w-[200px] overflow-hidden rounded-card border border-white/[0.08] bg-bg-elevated shadow-xl"
            >
              <button
                type="button"
                role="menuitem"
                onClick={stopAndDo(() => onResetAndPlay(youtubeId))}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-[13px] text-text transition-colors hover:bg-white/[0.06]"
              >
                <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
                <span>Recommencer du début</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={stopAndDo(() => onRemove(youtubeId))}
                className="flex w-full items-center gap-2 border-white/[0.04] border-t px-3 py-2.5 text-left text-[13px] text-text-muted transition-colors hover:bg-white/[0.06] hover:text-text"
              >
                <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                <span>Retirer de la liste</span>
              </button>
            </div>
          ) : null}
        </div>
        {/* Time left bottom-right */}
        <span className="absolute right-2 bottom-3 rounded-[4px] bg-black/70 px-1.5 py-0.5 font-medium font-mono text-[11px] text-white backdrop-blur-md">
          {formatDurationLong(remainingSeconds)} restantes
        </span>
        {/* Play overlay center — hover only, blanc 95% opaque */}
        <span
          aria-hidden="true"
          className="-translate-x-1/2 -translate-y-1/2 pointer-events-none absolute top-1/2 left-1/2 flex size-[52px] scale-[0.85] items-center justify-center rounded-full bg-white/95 text-bg opacity-0 transition-[transform,opacity] duration-200 ease-[var(--ease-spring)] group-hover/continue:scale-100 group-hover/continue:opacity-100"
        >
          <Play size={22} strokeWidth={0} fill="currentColor" />
        </span>
        {/* Progress bar bottom — gradient accent-from → accent-to */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-white/20"
        >
          <div
            className="h-full bg-gradient-to-r from-accent-from to-accent-to"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
      {/* Body : creator chip + title + meta */}
      <div className="pt-3 pr-1 pl-1">
        <div className="mb-1 inline-flex items-center gap-1.5 font-mono text-[11px] text-text-dim">
          {creatorAvatarUrl ? (
            <CreatorAvatar name={creatorName} avatarUrl={creatorAvatarUrl} size={16} />
          ) : (
            <span
              aria-hidden="true"
              className="flex size-4 items-center justify-center rounded-full font-semibold text-[9px] text-white"
              style={{ background: gradientStyle }}
            >
              {creatorName.slice(0, 1).toUpperCase()}
            </span>
          )}
          <span>{creatorName}</span>
        </div>
        <p className="mb-1 truncate font-medium text-[13px] text-text leading-[1.3]">{gameName}</p>
        <p className="font-mono text-[11px] text-accent-to">{percent}% · Reprendre →</p>
      </div>
    </Link>
  );
}

/** Placeholder pendant le 1er fetch de `/v1/me/watch-sessions/continue/`
 *  (user connecté, cache vide). Reproduit la silhouette de 4 cards 320px
 *  pour éviter le saut visuel à la résolution. Côté visiteur anonyme,
 *  pas de fetch async → ce composant ne s'affiche jamais. */
function ContinueWatchingSkeleton() {
  return (
    <section aria-hidden="true" className="mb-14">
      <div className="mb-4 px-4 sm:px-6 lg:px-8">
        <Skeleton className="mb-1.5 h-3 w-44" />
        <Skeleton className="h-6 w-56" />
      </div>
      <div className="no-scrollbar flex gap-4 overflow-hidden px-4 py-1 sm:px-6 lg:px-8">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="w-[320px] shrink-0">
            <Skeleton className="aspect-video w-full rounded-card" />
            <div className="pt-3">
              <Skeleton className="mb-1.5 h-3 w-24" />
              <Skeleton className="mb-1.5 h-3.5 w-40" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
