import { pluralize } from "@gamestackr/utils";
import { AnimatePresence, motion, useIsPresent } from "framer-motion";
import { ArrowDown, X } from "lucide-react";
import { type ReactNode, type Ref, useLayoutEffect, useMemo, useRef } from "react";
import { FavoritesEmptyState } from "@/components/favorites/FavoritesEmptyState";
import { FavoriteVideoCard } from "@/components/favorites/FavoriteVideoCard";
import { GameCard } from "@/components/GameCard";
import { GAME_GRID_CLASSES } from "@/components/GameGrid";
import { RetryNotice } from "@/components/LoadMore";
import { coverIndices } from "@/components/PlaceholderImage";
import { QueryError } from "@/components/QueryError";
import { SkeletonCard } from "@/components/Skeleton";
import { type FavoriteEntry, favoriteKey, useFavorites } from "@/favorites/useFavorites";
import { cn } from "@/lib/cn";
import { ICON_SIZE } from "@/lib/icons";
import { easeOut, motionDuration } from "@/lib/motion";
import { pageMeta } from "@/lib/routeMeta";
import { useReducedMotion } from "@/lib/useReducedMotion";

/** Page perso → noindex (mais liens suivis). */
export function meta() {
  return pageMeta({
    title: "Ma file",
    description: "Tes jeux et Let's Play sauvegardés sur Gamestackr.",
    noindex: true,
  });
}

// Grilles distinctes : jeux en portrait (2:3), Let's Play en paysage (16:9).
const VIDEO_GRID =
  "grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-y-8 xl:grid-cols-4";

/**
 * Page « Ma file » — favoris de l'utilisateur, en DEUX sections distinctes :
 * « Jeux » (jaquettes portrait) et « Let's Play » (vidéos 16:9, miniature +
 * titre de la vidéo). Jamais mélangés. PUBLIQUE (anonyme localStorage ↔ API).
 *
 * La grille apparaît en une fois. Seuls le retrait et le déplacement des
 * cartes voisines sont animés si la préférence du navigateur le permet.
 */
export default function FavoritesRoute() {
  const { items, isLoading, remove, failure, retry } = useFavorites();
  const reduceMotion = useReducedMotion();
  const page = useRef<HTMLDivElement>(null);
  const focusAfterRemoval = useRef<{ from: HTMLElement; index: number } | null>(null);

  const games = useMemo(() => items.filter((it) => it.type === "game" && it.game), [items]);
  const covers = useMemo(() => coverIndices(games.map(({ game }) => game ?? {})), [games]);
  const videos = useMemo(() => items.filter((it) => it.type === "video" && it.video), [items]);

  function onRemove(entry: FavoriteEntry, button: HTMLButtonElement) {
    if (button === document.activeElement && page.current) {
      const buttons = page.current.querySelectorAll<HTMLButtonElement>("[data-remove]");
      focusAfterRemoval.current = { from: button, index: Array.from(buttons).indexOf(button) };
    }
    void remove(entry);
  }

  // La carte sortante reste un instant dans le DOM. Viser sa remplaçante
  // dans l'ordre visuel (jeux puis vidéos), sans rattraper un focus déplacé.
  useLayoutEffect(() => {
    if (!page.current || !focusAfterRemoval.current || isLoading) return;
    const { from, index } = focusAfterRemoval.current;
    focusAfterRemoval.current = null;
    if (document.activeElement !== from && document.activeElement !== document.body) return;
    if (items.length === 0) {
      const catalog = page.current.querySelector("a");
      if (catalog) {
        catalog.focus();
        // En cas de refus du dernier retrait, ce lien disparaîtra à son tour.
        focusAfterRemoval.current = { from: catalog, index: 0 };
      }
      return;
    }
    const buttons = page.current.querySelectorAll<HTMLButtonElement>("[data-remove]");
    (buttons[index] ?? buttons[index - 1])?.focus();
  }, [items.length, isLoading]);

  return (
    <div ref={page} className="page-shell personal-page py-8 sm:py-12">
      <div className="mb-6 flex flex-wrap items-baseline gap-x-4 gap-y-2 border-bg-divider border-b pb-4 sm:mb-8 sm:pb-6">
        <h1 className="h-display-xl">Ma file</h1>
        {isLoading || items.length > 0 ? (
          <span role="status" aria-atomic="true" className={isLoading ? "sr-only" : "text-meta"}>
            {isLoading
              ? "Chargement de ta file…"
              : `${items.length} ${pluralize(items.length, "favori")}`}
          </span>
        ) : null}
        {!isLoading && games.length > 0 && videos.length > 0 && (
          <a
            href="#videos"
            className="ml-auto inline-flex min-h-11 items-center gap-2 self-center font-medium text-accent text-sm hover:underline"
          >
            <span>
              <span className="max-sm:sr-only">Aller aux </span>Let's Play
            </span>
            <ArrowDown size={ICON_SIZE.md} aria-hidden />
          </a>
        )}
      </div>

      {isLoading ? (
        <div className={GAME_GRID_CLASSES}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : failure && !items.length ? (
        <QueryError
          title={
            failure === "session"
              ? "Impossible de vérifier ta session"
              : "Impossible de charger ta file"
          }
          description="Vérifie ta connexion et réessaie pour retrouver tes jeux et tes vidéos."
          onRetry={retry}
        />
      ) : items.length === 0 ? (
        <FavoritesEmptyState tab="all" />
      ) : (
        <div className="space-y-12">
          {failure && <RetryNotice message="Impossible d’actualiser ta file." onRetry={retry} />}
          {games.length > 0 ? (
            <FavoritesSection
              title="Jeux"
              items={games}
              gridClass={GAME_GRID_CLASSES}
              reduceMotion={reduceMotion}
              onRemove={onRemove}
              renderCard={(e, i) =>
                e.game?.slug ? (
                  <GameCard
                    illustrationIndex={covers[i]}
                    slug={e.game.slug}
                    name={e.game.name}
                    assets={e.game.assets}
                    year={e.game.first_release_year}
                    category={e.game.category ?? null}
                  />
                ) : null
              }
            />
          ) : null}

          {videos.length > 0 ? (
            <FavoritesSection
              id="videos"
              title="Let's Play"
              items={videos}
              gridClass={VIDEO_GRID}
              reduceMotion={reduceMotion}
              onRemove={onRemove}
              renderCard={(e) => (e.video ? <FavoriteVideoCard video={e.video} /> : null)}
            />
          ) : null}
        </div>
      )}
    </div>
  );
}

interface FavoritesSectionProps {
  id?: string;
  title: string;
  items: FavoriteEntry[];
  gridClass: string;
  reduceMotion: boolean;
  onRemove: (entry: FavoriteEntry, button: HTMLButtonElement) => void;
  renderCard: (entry: FavoriteEntry, index: number) => ReactNode;
}

/** Une section de favoris (titre + compteur + grille animée avec retrait). */
function FavoritesSection({
  id,
  title,
  items,
  gridClass,
  reduceMotion,
  onRemove,
  renderCard,
}: FavoritesSectionProps) {
  return (
    <section>
      <header className="mb-4 flex items-baseline gap-3">
        <h2 id={id} className="h-display-lg">
          {title}
        </h2>
        <span className="text-meta">{items.length}</span>
      </header>
      <ul className={cn("relative", gridClass)}>
        <AnimatePresence initial={false} mode="popLayout">
          {items.map((entry, i) => (
            <FavoriteItem
              key={favoriteKey(entry.type, entry.targetId)}
              entry={entry}
              onRemove={onRemove}
              reduceMotion={reduceMotion}
            >
              {renderCard(entry, i)}
            </FavoriteItem>
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}

/** popLayout mesure la carte via sa ref et la garde pendant le fondu de sortie. */
function FavoriteItem({
  ref,
  entry,
  onRemove,
  reduceMotion,
  children,
}: Pick<FavoritesSectionProps, "onRemove" | "reduceMotion"> & {
  ref?: Ref<HTMLLIElement>;
  entry: FavoriteEntry;
  children: ReactNode;
}) {
  const present = useIsPresent();
  const name = entry.game?.name ?? entry.video?.name;
  return (
    <motion.li
      ref={ref}
      inert={!present}
      aria-hidden={!present}
      layout={reduceMotion ? false : "position"}
      initial={false}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: reduceMotion ? 1 : 0.96 }}
      transition={{
        ease: easeOut,
        duration: reduceMotion ? 0 : motionDuration.fast,
        layout: { ease: easeOut, duration: reduceMotion ? 0 : motionDuration.normal },
      }}
      className="relative min-w-0"
    >
      {children}
      <button
        type="button"
        data-remove={present || undefined}
        onClick={(event) => {
          if (present && event.detail <= 1) onRemove(entry, event.currentTarget);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && event.repeat) event.preventDefault();
        }}
        aria-label={name ? `Retirer ${name} de ma file` : "Retirer de ma file"}
        className="pressable group/remove absolute top-0 left-0 z-10 grid size-11 place-items-center rounded-button text-text"
      >
        <span className="grid size-8 place-items-center rounded-full bg-overlay-strong transition-colors group-hover/remove:bg-bg-chip-active group-hover/remove:text-status-error group-focus-visible/remove:text-status-error">
          <X size={ICON_SIZE.lg} aria-hidden />
        </span>
      </button>
    </motion.li>
  );
}
