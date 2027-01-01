/**
 * Types + helpers PURS des favoris, partagés web ↔ mobile.
 *
 * WHY : même pattern que `watch/watchTracking.ts` — la shape unifiée d'un
 *   favori (localStorage anonyme + API connectée) et ses helpers de mapping /
 *   validation vivaient dans `apps/web/src/lib/useFavorites.ts`, inaccessibles
 *   au mobile. Montés ici pour préparer la parité mobile sans dupliquer la
 *   logique. Aucune dépendance React / DOM / RN → testable seul et importable
 *   des deux plateformes.
 */

import type { Favorite, FavoriteType, Playlist, Video } from "../types";

/** Cible nichée d'un favori telle que rendue par l'API (GameListSerializer pour
 *  un jeu, FavoriteVideoSerializer pour une vidéo). On réutilise les types du
 *  schéma `Favorite` pour garantir la compat avec les cards côté UI. */
export type FavoriteGame = NonNullable<Favorite["game"]>;
export type FavoriteVideo = NonNullable<Favorite["video"]>;

/** Snapshot unifié d'un favori — surface identique entre localStorage (visiteur
 *  anonyme) et API (user connecté), pour que la page favoris et les boutons
 *  consomment la même shape (cf. `ContinueWatchingEntry`). */
export interface FavoriteEntry {
  type: FavoriteType;
  /** id Django de la cible (`game.id` ou `video.id`) — clé de membership. */
  targetId: number;
  /** ISO timestamp de l'ajout (tri DESC). */
  addedAt: string;
  /** pk du favori côté backend (remote) — `null` en local. Sert au DELETE par pk. */
  serverId: number | null;
  /** Cible nichée pour rendre la card (l'une des deux selon `type`). */
  game: FavoriteGame | null;
  video: FavoriteVideo | null;
}

/** Garde-fou : un localStorage anonyme borné évite un payload de migration absurde. */
export const LOCAL_FAVORITES_MAX_ENTRIES = 500;

/** Clé de membership `type:id` (un jeu et une vidéo de même id ne collisionnent pas). */
export function favoriteKey(type: FavoriteType, targetId: number): string {
  return `${type}:${targetId}`;
}

/** Valide une entrée parsée depuis le storage local (payload user-mutable). */
export function isValidFavoriteEntry(it: unknown): it is FavoriteEntry {
  if (typeof it !== "object" || it === null) return false;
  const e = it as Partial<FavoriteEntry>;
  return (
    (e.type === "game" || e.type === "video") &&
    typeof e.targetId === "number" &&
    typeof e.addedAt === "string" &&
    (e.type === "game" ? e.game != null : e.video != null)
  );
}

/** Convertit un `Favorite` (API) en `FavoriteEntry` (shape UI unifiée). */
export function remoteToFavoriteEntry(f: Favorite): FavoriteEntry {
  const targetId = f.game ? f.game.id : (f.video?.id ?? 0);
  return {
    type: f.type as FavoriteType,
    targetId,
    addedAt: f.created_at,
    serverId: f.id,
    game: f.game ?? null,
    video: f.video ?? null,
  };
}

/** Le titre YouTube est le sous-titre de l'épisode dans la playlist. */
export function videoFavoriteEntry(playlist: Playlist, video: Video): FavoriteEntry {
  return {
    type: "video",
    targetId: video.id,
    addedAt: "",
    serverId: null,
    game: null,
    video: {
      id: video.id,
      youtube_id: video.youtube_id,
      name: video.subtitle || video.title,
      thumbnail_url: video.thumbnail_url ?? "",
      playlist_id: playlist.id,
      game_name: playlist.game.name,
      game_slug: playlist.game.slug ?? "",
    },
  };
}

/** Un identifiant de ligne serveur n'est jamais fiable dans le stockage anonyme. */
export function sanitizeLocalFavorites(entries: unknown[]): FavoriteEntry[] {
  return entries.filter(isValidFavoriteEntry).map((entry) => ({ ...entry, serverId: null }));
}
