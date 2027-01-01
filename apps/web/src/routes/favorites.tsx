import { pluralize } from "@gamestackr/utils";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Bookmark, X } from "lucide-react";
import type { ReactNode } from "react";
import { useMemo } from "react";
import { FavoritesEmptyState } from "@/components/favorites/FavoritesEmptyState";
import { FavoriteVideoCard } from "@/components/favorites/FavoriteVideoCard";
import { GameCard } from "@/components/GameCard";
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
  const videos = useMemo(() => items.filter((it) => it.type === "video" && it.video), [items]);

  return (
    <div className="mx-auto max-w-[1680px] px-4 pt-8 pb-12 sm:px-6 lg:px-8">
      <div className="mb-7 flex items-center gap-2.5">
        <Bookmark size={22} strokeWidth={2} className="text-accent-to" aria-hidden="true" />
        <h1 className="font-bold text-2xl text-text sm:text-3xl">Ma file</h1>
        <span
          aria-live="polite"
          aria-atomic="true"
          className="font-medium font-mono text-[13px] text-text-dim tabular-nums"
        >
          {items.length > 0 ? `${items.length} ${pluralize(items.length, "favori")}` : ""}
        </span>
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
              renderCard={(e) =>
                e.game?.slug ? (
                  <GameCard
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
  title: string;
  items: FavoriteEntry[];
  gridClass: string;
  reduceMotion: boolean | null;
  onRemove: (type: FavoriteEntry["type"], targetId: number) => void;
  getName: (entry: FavoriteEntry) => string | undefined;
  renderCard: (entry: FavoriteEntry) => ReactNode;
}

/** Une section de favoris (titre + compteur + grille animée avec retrait). */
function FavoritesSection({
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
        <h2 className="font-display font-semibold text-[20px] text-text -tracking-[0.02em] sm:text-[22px]">
          {title}
        </h2>
        <span className="font-medium font-mono text-[12px] text-text-dim tabular-nums">
          {items.length}
        </span>
      </header>
      <ul className={gridClass}>
        <AnimatePresence mode="popLayout">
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
                className="group/fav relative"
              >
                {renderCard(entry)}
                <button
                  type="button"
                  onClick={() => onRemove(entry.type, entry.targetId)}
                  aria-label={name ? `Retirer ${name} de ma file` : "Retirer de ma file"}
                  className="absolute top-1.5 right-1.5 z-10 flex size-7 items-center justify-center rounded-full bg-black/60 text-white opacity-0 backdrop-blur-sm transition-opacity hover:bg-black/80 focus-visible:opacity-100 group-hover/fav:opacity-100"
                >
                  <X size={15} strokeWidth={2.5} aria-hidden="true" />
                </button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </section>
  );
}
