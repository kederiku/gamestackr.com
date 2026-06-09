import type { FavoriteType } from "@gamestackr/api-client";
import { Bookmark, PackageOpen, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { EmptyState } from "@/components/EmptyState";
import { GameCard } from "@/components/GameCard";
import { LetsPlayCard } from "@/components/LetsPlayCard";
import { cn } from "@/lib/cn";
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

type Tab = "all" | FavoriteType;

const TABS: { key: Tab; label: string }[] = [
  { key: "all", label: "Tout" },
  { key: "game", label: "Jeux" },
  { key: "playlist", label: "Playlists" },
];

/**
 * Page « Ma file » — favoris de l'utilisateur (jeux + playlists), unifiés.
 *
 * WHY : point de consultation des sauvegardes faites via les boutons favori
 *   (lecteur + hero). PUBLIQUE : un visiteur anonyme y retrouve ses favoris
 *   localStorage (cf. `useFavorites`), un user connecté ses favoris serveur.
 * STRUCTURE :
 *   - Titre + onglets Tout / Jeux / Playlists (filtre client sur la même data)
 *   - Grille de cards (GameCard pour un jeu, LetsPlayCard pour une playlist),
 *     chacune avec un bouton retrait (X) en overlay.
 *   - Empty state contextualisé (anonyme : invite à explorer).
 * DEPS : `useFavorites()` (local/remote transparent).
 */
export default function FavoritesRoute() {
  const { items, isLoading, remove } = useFavorites();
  const [tab, setTab] = useState<Tab>("all");

  const filtered = useMemo(
    () => (tab === "all" ? items : items.filter((it) => it.type === tab)),
    [items, tab],
  );

  return (
    <div className="mx-auto max-w-[1680px] px-4 pt-8 pb-12 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center gap-2.5">
        <Bookmark size={22} strokeWidth={2} className="text-accent-to" aria-hidden="true" />
        <h1 className="font-bold text-2xl text-text sm:text-3xl">Ma file</h1>
        {items.length > 0 ? (
          <span className="font-medium font-mono text-[13px] text-text-dim tabular-nums">
            {items.length}
          </span>
        ) : null}
      </div>

      {/* Onglets de filtre par type. */}
      <div className="mb-7 flex gap-1.5" role="tablist" aria-label="Filtrer les favoris">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "rounded-pill px-4 py-1.5 font-medium text-sm transition-colors",
              tab === t.key
                ? "bg-bg-chip-active text-text"
                : "bg-bg-chip text-text-muted hover:bg-bg-chip-active/60 hover:text-text",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="aspect-[2/3] animate-pulse rounded-card bg-bg-chip" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={PackageOpen}
          title="Aucun favori"
          description="Sauvegarde des jeux et des Let's Play avec le bouton « Ajouter à ma file » pour les retrouver ici."
          action={
            <Link
              to="/browse"
              className="inline-flex h-11 items-center gap-2 rounded-button bg-gradient-to-r from-accent-from to-accent-to px-5 font-medium text-white transition-all hover:brightness-110"
            >
              Explorer le catalogue
            </Link>
          }
        />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6">
          {filtered.map((entry) => (
            <li key={`${entry.type}:${entry.targetId}`} className="group/fav relative">
              <FavoriteCard entry={entry} />
              <button
                type="button"
                onClick={() => remove(entry.type, entry.targetId)}
                aria-label="Retirer de ma file"
                className="absolute top-1.5 right-1.5 z-10 flex size-7 items-center justify-center rounded-full bg-black/60 text-white opacity-0 backdrop-blur-sm transition-opacity hover:bg-black/80 focus-visible:opacity-100 group-hover/fav:opacity-100"
              >
                <X size={15} strokeWidth={2.5} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Rend la card adaptée au type de favori. `null` si la donnée nichée manque
 *  (entrée corrompue) — défensif. */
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
