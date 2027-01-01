import { pluralize } from "@gamestackr/utils";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDown, X } from "lucide-react";
import type { ReactNode } from "react";
import { useMemo } from "react";
import { FavoritesEmptyState } from "@/components/favorites/FavoritesEmptyState";
import { FavoriteVideoCard } from "@/components/favorites/FavoriteVideoCard";
import { GameCard } from "@/components/GameCard";
import { coverIndices } from "@/components/PlaceholderImage";
import { SkeletonCard } from "@/components/Skeleton";
import { type FavoriteEntry, useFavorites } from "@/favorites/useFavorites";
import { pageMeta } from "@/lib/routeMeta";

/** Page perso → noindex (mais liens suivis). */
export function meta() {
  return pageMeta({
    title: "Ma file",
    description: "Tes jeux et Let's Play sauvegardés sur Gamestackr.",
    noindex: true,
  });
}

// Grilles distinctes : jeux en portrait (2:3), Let's Play en paysage (16:9).
const GAME_GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6";
const VIDEO_GRID = "grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

/**
 * Page « Ma file » — favoris de l'utilisateur, en DEUX sections distinctes :
 * « Jeux » (jaquettes portrait) et « Let's Play » (vidéos 16:9, miniature +
 * titre de la vidéo). Jamais mélangés. PUBLIQUE (anonyme localStorage ↔ API).
 *
 * Animations d'entrée en stagger + retrait slide-out (AnimatePresence), le tout
 * désactivé sous `prefers-reduced-motion`.
 */
export default function FavoritesRoute() {
  const { items, isLoading, remove } = useFavorites();
  const reduceMotion = useReducedMotion();

  const games = useMemo(() => items.filter((it) => it.type === "game" && it.game), [items]);
  const covers = useMemo(
    () => coverIndices(games.map(({ game }) => ({ slug: game?.slug }))),
    [games],
  );
  const videos = useMemo(() => items.filter((it) => it.type === "video" && it.video), [items]);

  return (
    <div className="page-shell py-8 sm:py-12">
      <div className="mb-6 flex flex-wrap items-baseline gap-x-4 gap-y-2 border-bg-divider border-b pb-4 sm:mb-8 sm:pb-6">
        <h1 className="h-display-xl">Ma file</h1>
        <span aria-live="polite" aria-atomic="true" className="text-meta">
          {!isLoading && items.length > 0
            ? `${items.length} ${pluralize(items.length, "favori")}`
            : ""}
        </span>
        {!isLoading && games.length > 0 && videos.length > 0 && (
          <a
            href="#videos"
            className="ml-auto inline-flex min-h-11 items-center gap-2 self-center font-medium text-accent text-sm hover:underline"
          >
            <span>
              <span className="max-sm:sr-only">Aller aux </span>Let's Play
            </span>
            <ArrowDown size={16} aria-hidden />
          </a>
        )}
      </div>

      {isLoading ? (
        <div className={GAME_GRID}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <FavoritesEmptyState tab="all" />
      ) : (
        <div className="space-y-12">
          {games.length > 0 ? (
            <FavoritesSection
              title="Jeux"
              items={games}
              gridClass={GAME_GRID}
              reduceMotion={reduceMotion}
              onRemove={remove}
              getName={(e) => e.game?.name}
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
              onRemove={remove}
              getName={(e) => e.video?.name}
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
  reduceMotion: boolean | null;
  onRemove: (type: FavoriteEntry["type"], targetId: number) => void;
  getName: (entry: FavoriteEntry) => string | undefined;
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
  getName,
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
      <ul className={gridClass}>
        <AnimatePresence initial={false} mode="popLayout">
          {items.map((entry, i) => {
            const name = getName(entry);
            return (
              <motion.li
                key={`${entry.type}:${entry.targetId}`}
                layout={!reduceMotion}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{
                  opacity: 0,
                  scale: reduceMotion ? 1 : 0.95,
                  transition: { duration: reduceMotion ? 0 : 0.15 },
                }}
                transition={{
                  duration: reduceMotion ? 0 : 0.25,
                  delay: reduceMotion ? 0 : Math.min(i * 0.03, 0.3),
                }}
                className="relative min-w-0"
              >
                {renderCard(entry, i)}
                <button
                  type="button"
                  onClick={() => onRemove(entry.type, entry.targetId)}
                  aria-label={name ? `Retirer ${name} de ma file` : "Retirer de ma file"}
                  className="absolute top-0 left-0 z-10 grid size-11 place-items-center rounded-button text-text"
                >
                  <span className="grid size-8 place-items-center rounded-full bg-overlay-strong transition-colors hover:bg-bg-chip-active">
                    <X size={18} aria-hidden="true" />
                  </span>
                </button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </section>
  );
}
