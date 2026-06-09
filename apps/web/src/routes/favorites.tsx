import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Bookmark, X } from "lucide-react";
import { useMemo, useState } from "react";
import { FavoritesEmptyState, type FavoritesTab } from "@/components/favorites/FavoritesEmptyState";
import { FavoritesTabBar } from "@/components/favorites/FavoritesTabBar";
import { GameCard } from "@/components/GameCard";
import { LetsPlayCard } from "@/components/LetsPlayCard";
import { SkeletonCard } from "@/components/Skeleton";
import { pageMeta } from "@/lib/routeMeta";
import { type FavoriteEntry, useFavorites } from "@/lib/useFavorites";

/** Page perso → noindex (mais liens suivis). */
export function meta() {
  return pageMeta({
    title: "Ma file",
    description: "Tes jeux et Let's Play sauvegardés sur Gamestackr.",
    noindex: true,
  });
}

const GRID_CLASS = "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6";

/**
 * Page « Ma file » — favoris de l'utilisateur (jeux + playlists), unifiés.
 *
 * WHY : point de consultation des sauvegardes (boutons favori lecteur + hero).
 *   PUBLIQUE : anonyme → favoris localStorage, connecté → favoris serveur (cf.
 *   useFavorites, transparent). Pensée comme un espace perso vivant.
 * STRUCTURE :
 *   - Header : icône + titre + compteur `aria-live` (annoncé aux lecteurs d'écran).
 *   - Onglets Tout / Jeux / Playlists (FavoritesTabBar, roving clavier + compteurs).
 *   - Contenu : skeleton shimmer (loading) · empty contextualisé par onglet ·
 *     grille animée (entrée en stagger, retrait slide-out via AnimatePresence).
 *   - Respect strict de `prefers-reduced-motion` (useReducedMotion).
 * DEPS : `useFavorites()` (local/remote transparent), framer-motion.
 */
export default function FavoritesRoute() {
  const { items, isLoading, remove } = useFavorites();
  const [tab, setTab] = useState<FavoritesTab>("all");
  const reduceMotion = useReducedMotion();

  const counts = useMemo(
    () => ({
      all: items.length,
      game: items.filter((it) => it.type === "game").length,
      playlist: items.filter((it) => it.type === "playlist").length,
    }),
    [items],
  );

  const filtered = useMemo(
    () => (tab === "all" ? items : items.filter((it) => it.type === tab)),
    [items, tab],
  );

  return (
    <div className="mx-auto max-w-[1680px] px-4 pt-8 pb-12 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-6 flex items-center gap-2.5">
        <Bookmark size={22} strokeWidth={2} className="text-accent-to" aria-hidden="true" />
        <h1 className="font-bold text-2xl text-text sm:text-3xl">Ma file</h1>
        <span
          aria-live="polite"
          aria-atomic="true"
          className="font-medium font-mono text-[13px] text-text-dim tabular-nums"
        >
          {items.length > 0 ? `${items.length} ${items.length > 1 ? "favoris" : "favori"}` : ""}
        </span>
      </div>

      <div className="mb-7">
        <FavoritesTabBar tab={tab} onChange={setTab} counts={counts} />
      </div>

      {isLoading ? (
        <div className={GRID_CLASS}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <motion.div
          key={tab}
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.2 }}
        >
          <FavoritesEmptyState tab={tab} />
        </motion.div>
      ) : (
        <ul className={GRID_CLASS}>
          <AnimatePresence mode="popLayout">
            {filtered.map((entry, i) => {
              const name = entry.type === "game" ? entry.game?.name : entry.playlist?.game?.name;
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
                  <FavoriteCard entry={entry} />
                  <button
                    type="button"
                    onClick={() => remove(entry.type, entry.targetId)}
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
      )}
    </div>
  );
}

/** Rend la card adaptée au type de favori. `null` si la donnée nichée manque. */
function FavoriteCard({ entry }: { entry: FavoriteEntry }) {
  if (entry.type === "game" && entry.game?.slug) {
    return (
      <GameCard
        slug={entry.game.slug}
        name={entry.game.name}
        assets={entry.game.assets}
        year={entry.game.first_release_year}
        category={entry.game.category ?? null}
      />
    );
  }
  if (
    entry.type === "playlist" &&
    entry.playlist?.game?.slug &&
    entry.playlist.first_video_youtube_id
  ) {
    return (
      <LetsPlayCard
        slug={entry.playlist.game.slug}
        name={entry.playlist.game.name}
        assets={entry.playlist.game.assets}
        year={entry.playlist.game.first_release_year}
        category={entry.playlist.game.category ?? null}
        playlistId={entry.playlist.id}
        firstVideoYoutubeId={entry.playlist.first_video_youtube_id}
      />
    );
  }
  return null;
}
