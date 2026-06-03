import type { components } from "@gamestackr/api-types";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  useClearAllWatchSessions,
  useDeleteWatchSession,
  useMe,
  useResetWatchSession,
  useUpsertWatchSession,
  useWatchSessionsContinue,
} from "@/api/queries";
import { STORAGE_KEYS } from "@/lib/storageKeys";

type RemoteWatchSession = components["schemas"]["WatchSession"];

/** Snapshot d'un épisode visionné — surface unifiée entre la persistance
 *  localStorage (visiteur anonyme) et l'API (`/v1/me/watch-sessions/` pour
 *  user connecté). Le composant `ContinueWatching` consomme la même shape
 *  dans les deux cas — c'est volontaire pour éviter un branchement côté UI. */
export interface ContinueWatchingEntry {
  /** Id Django de la `Video` (FK PK). Indispensable pour appeler les
   *  endpoints API qui prennent `video_id` (upsert / delete by video).
   *  Stocké aussi côté localStorage pour pouvoir migrer en bulk au login. */
  videoId: number;
  /** YouTube video id — clé naturelle de dédup (un user voit la même vidéo,
   *  on remplace l'ancienne entrée en remontant en tête). */
  youtubeId: string;
  playlistId: number;
  videoTitle: string;
  videoThumbnail: string;
  videoDurationSeconds: number;
  /** 1-based index dans la playlist (cohérent avec l'affichage "EP 04"). */
  epNum: number;
  totalEpisodes: number;
  gameSlug: string;
  gameName: string;
  creatorName: string;
  creatorSlug: string;
  creatorAvatarUrl: string | null;
  /** Position de lecture (s). Mise à jour par le player via `updateProgress`.
   *  0 = jamais commencée. Clampée à `videoDurationSeconds` côté render. */
  progressSeconds: number;
  /** ISO timestamp du dernier `add` (PAS du dernier `updateProgress` — on
   *  veut conserver l'ordre du "dernier épisode commencé", pas du dernier
   *  tick de progress). Sert au tri DESC + filtre TTL. */
  watchedAt: string;
  /** `true` quand `progress_seconds >= duration * 0.95`. Calculé côté serveur
   *  pour la version remote, côté client (lazy) pour la version local. */
  completed: boolean;
  /** Id côté backend — uniquement présent pour les entrées remote. Permet
   *  le DELETE par id (vs le youtube_id côté localStorage). */
  serverId?: number;
}

const STORAGE_KEY = STORAGE_KEYS.continueWatching;
const MAX_ENTRIES = 10;
const TTL_MS = 14 * 24 * 60 * 60 * 1000;
/** Seuil aligné avec le backend (`watch_history.models.COMPLETION_THRESHOLD`). */
export const COMPLETION_THRESHOLD = 0.95;

function isCompleted(progress: number, duration: number): boolean {
  if (duration <= 0) return false;
  return progress / duration >= COMPLETION_THRESHOLD;
}

function isValidEntry(it: unknown): it is ContinueWatchingEntry {
  if (typeof it !== "object" || it === null) return false;
  const e = it as Partial<ContinueWatchingEntry>;
  return (
    typeof e.videoId === "number" &&
    typeof e.youtubeId === "string" &&
    typeof e.playlistId === "number" &&
    typeof e.videoTitle === "string" &&
    typeof e.videoThumbnail === "string" &&
    typeof e.videoDurationSeconds === "number" &&
    typeof e.epNum === "number" &&
    typeof e.totalEpisodes === "number" &&
    typeof e.gameSlug === "string" &&
    typeof e.gameName === "string" &&
    typeof e.creatorName === "string" &&
    typeof e.creatorSlug === "string" &&
    (typeof e.creatorAvatarUrl === "string" || e.creatorAvatarUrl === null) &&
    typeof e.progressSeconds === "number" &&
    typeof e.watchedAt === "string"
  );
}

function readStorage(): ContinueWatchingEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed
      .filter((it) => {
        if (!isValidEntry(it)) return false;
        const ts = new Date(it.watchedAt).getTime();
        return Number.isFinite(ts) && now - ts < TTL_MS;
      })
      .map((it: ContinueWatchingEntry) => ({
        ...it,
        // `completed` est ajouté tardivement au shape — on le dérive pour les
        // entrées anciennes qui ne l'avaient pas en storage.
        completed: it.completed ?? isCompleted(it.progressSeconds, it.videoDurationSeconds),
      }));
  } catch {
    return [];
  }
}

function writeStorage(items: ContinueWatchingEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // localStorage peut être plein ou désactivé (mode privé Safari).
    // Échec silencieux — aligné avec `useRecentlyViewed`.
  }
}

/** Convertit une session API en `ContinueWatchingEntry`. */
function remoteToEntry(s: RemoteWatchSession): ContinueWatchingEntry {
  // Note : les champs aplatis viennent du serializer enrichi (cf.
  // `apps/api/apps/watch_history/serializers.py`). `progress_seconds` est
  // optionnel dans le schéma OpenAPI (PositiveIntegerField, default=0).
  return {
    serverId: s.id,
    // `video_pk` est l'id Django de la `Video` — exposé par le serializer
    // spécialement pour permettre `useUpsertWatchSession` (qui attend
    // `video_id` en POST) sans devoir re-fetcher la playlist.
    videoId: s.video_pk,
    youtubeId: s.youtube_id,
    playlistId: s.playlist_id,
    videoTitle: s.video_title,
    videoThumbnail: s.video_thumbnail,
    videoDurationSeconds: s.duration_seconds,
    epNum: s.ep_num,
    totalEpisodes: s.total_episodes,
    gameSlug: s.game_slug,
    gameName: s.game_name,
    creatorName: s.creator_name,
    creatorSlug: s.creator_slug,
    creatorAvatarUrl: s.creator_avatar_url || null,
    progressSeconds: s.progress_seconds ?? 0,
    watchedAt: s.updated_at,
    completed: s.completed,
  };
}

interface ContinueWatchingApi {
  items: ContinueWatchingEntry[];
  /** True quand la source distante est en cours de fetch initial et que le
   *  cache est vide. Permet d'afficher un skeleton côté UI sans réintroduire
   *  un check `useMe()` dans le composant. Toujours `false` pour le path
   *  local (localStorage est synchrone). */
  isLoading: boolean;
  add(entry: Omit<ContinueWatchingEntry, "watchedAt" | "completed">): void;
  remove(youtubeId: string): void;
  /** Met à jour la position de lecture. `videoId` (PK Django) sert au path
   *  remote (POST upsert direct), `youtubeId` au path local (lookup dans le
   *  store). Les deux sont requis car le caller (route lecteur) les a
   *  toujours dispo et ça évite de devoir matcher l'un à partir de l'autre
   *  côté hook — notamment quand l'endpoint `/continue/` retourne déjà
   *  dédoublonné par playlist et que la vidéo courante n'y figure pas. */
  updateProgress(videoId: number, youtubeId: string, progressSeconds: number): void;
  /** Réinitialise une session à `progress=0, completed=false` — utilisé par
   *  l'option « Recommencer du début » du menu kebab. Diffère d'un upsert
   *  avec 0 qui préserve l'existant. */
  reset(youtubeId: string): void;
  clear(): void;
}

/** Implémentation localStorage — visiteur anonyme. Pattern aligné avec
 *  `useRecentlyViewed` (StorageEvent cross-tab + TTL). Exporté pour les
 *  tests unitaires qui veulent isoler la persistance sans QueryClient. */
export function useLocalContinueWatching(): ContinueWatchingApi {
  const [items, setItems] = useState<ContinueWatchingEntry[]>(() => readStorage());

  useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setItems(readStorage());
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  const add = useCallback((entry: Omit<ContinueWatchingEntry, "watchedAt" | "completed">) => {
    if (!entry.youtubeId || !entry.playlistId) return;
    setItems((current) => {
      const existing = current.find((it) => it.youtubeId === entry.youtubeId);
      const progressSeconds =
        entry.progressSeconds > 0 ? entry.progressSeconds : (existing?.progressSeconds ?? 0);
      const next: ContinueWatchingEntry = {
        ...entry,
        progressSeconds,
        watchedAt: new Date().toISOString(),
        // `completed` ne descend JAMAIS à false — voir
        // `WatchSession.recompute_completed` côté backend pour la même règle.
        completed:
          existing?.completed === true || isCompleted(progressSeconds, entry.videoDurationSeconds),
      };
      const filtered = current.filter((it) => it.youtubeId !== entry.youtubeId);
      const updated = [next, ...filtered].slice(0, MAX_ENTRIES);
      writeStorage(updated);
      return updated;
    });
  }, []);

  const remove = useCallback((youtubeId: string) => {
    setItems((current) => {
      const next = current.filter((it) => it.youtubeId !== youtubeId);
      writeStorage(next);
      return next;
    });
  }, []);

  const updateProgress = useCallback(
    (_videoId: number, youtubeId: string, progressSeconds: number) => {
      // `_videoId` ignoré côté local (le store est indexé par `youtubeId`)
      // — signature alignée avec le path remote.
      if (!Number.isFinite(progressSeconds) || progressSeconds < 0) return;
      setItems((current) => {
        const idx = current.findIndex((it) => it.youtubeId === youtubeId);
        if (idx === -1) return current;
        const target = current[idx];
        if (!target) return current;
        const updated: ContinueWatchingEntry = {
          ...target,
          progressSeconds,
          completed: target.completed || isCompleted(progressSeconds, target.videoDurationSeconds),
        };
        const next = [...current];
        next[idx] = updated;
        writeStorage(next);
        return next;
      });
    },
    [],
  );

  const reset = useCallback((youtubeId: string) => {
    setItems((current) => {
      const idx = current.findIndex((it) => it.youtubeId === youtubeId);
      if (idx === -1) return current;
      const target = current[idx];
      if (!target) return current;
      const updated: ContinueWatchingEntry = {
        ...target,
        progressSeconds: 0,
        completed: false,
      };
      const next = [...current];
      next[idx] = updated;
      writeStorage(next);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setItems(() => {
      writeStorage([]);
      return [];
    });
  }, []);

  // Filtre les entrées « complétées » : la section « continue à regarder »
  // est une logique de reprise, pas un historique brut.
  const visible = useMemo(() => items.filter((it) => !it.completed), [items]);

  return { items: visible, isLoading: false, add, remove, updateProgress, reset, clear };
}

/** Implémentation backend — user connecté. La liste vient de
 *  `/v1/me/watch-sessions/?completed=false` (filtré serveur-side). */
function useRemoteContinueWatching(enabled: boolean): ContinueWatchingApi {
  const { data, isLoading } = useWatchSessionsContinue({ enabled });
  // IMPORTANT : on destructure `.mutate` (stable dans TanStack Query v5)
  // plutôt que le result complet du `useMutation`. Le result entier change
  // de référence à chaque render (data/status/etc.), ce qui ferait re-créer
  // les useCallback ci-dessous → useEffect du caller (route lecteur) re-
  // trigger → `mutate` → `invalidateQueries` → refetch → re-render → boucle
  // infinie de POST `/v1/me/watch-sessions/` (cause des 429 observés).
  const { mutate: upsertMutate } = useUpsertWatchSession();
  const { mutate: removeMutate } = useDeleteWatchSession();
  const { mutate: resetMutate } = useResetWatchSession();
  const { mutate: clearAllMutate } = useClearAllWatchSessions();

  const items = useMemo<ContinueWatchingEntry[]>(() => {
    if (!data) return [];
    // `data` vient de `/v1/me/watch-sessions/continue/` — déjà dédoublonné
    // par playlist côté serveur (1 vidéo par série, l'épisode max), trié
    // `-updated_at`, et capé à 10. Pas de dedup additionnel ici.
    return data.map(remoteToEntry);
  }, [data]);

  const apiAdd = useCallback(
    (entry: Omit<ContinueWatchingEntry, "watchedAt" | "completed">) => {
      if (!entry.videoId || entry.videoId <= 0) return;
      // `progress_seconds` côté backend est un PositiveIntegerField — il
      // refuse les flottants (et `YT.Player.getCurrentTime()` retourne un
      // float comme 6.939). On arrondit ici pour matcher le contrat.
      upsertMutate({
        video_id: entry.videoId,
        progress_seconds: Math.floor(entry.progressSeconds),
      });
    },
    [upsertMutate],
  );

  const apiUpdateProgress = useCallback(
    (videoId: number, _youtubeId: string, progressSeconds: number) => {
      // Le `videoId` (PK Django) est passé par le caller — on n'a pas à le
      // chercher dans `items`. CRUCIAL car `items` vient de l'endpoint
      // `/continue/` qui est DÉDOUBLONNÉ par playlist : la vidéo courante
      // peut ne pas y figurer (ex: ep 3 d'une série où ep 5 est déjà tracké).
      // Sans ce fix, l'update était silencieusement ignoré → un seul POST
      // au mount puis plus rien.
      if (!videoId || videoId <= 0) return;
      upsertMutate({
        video_id: videoId,
        progress_seconds: Math.floor(progressSeconds),
      });
    },
    [upsertMutate],
  );

  const apiRemove = useCallback(
    (youtubeId: string) => {
      const target = items.find((it) => it.youtubeId === youtubeId);
      if (!target?.serverId) return;
      removeMutate(target.serverId);
    },
    [items, removeMutate],
  );

  const apiReset = useCallback(
    (youtubeId: string) => {
      const target = items.find((it) => it.youtubeId === youtubeId);
      if (!target?.serverId) return;
      resetMutate(target.serverId);
    },
    [items, resetMutate],
  );

  const apiClear = useCallback(() => {
    // Purge atomique via DELETE /clear/ (un seul appel) plutôt qu'un DELETE
    // par item : `items` ne contient au plus que les ≤10 entrées dédoublonnées
    // de `/continue/`, donc un remove item-par-item ne viderait que cette page
    // et laisserait le reste de l'historique.
    clearAllMutate();
  }, [clearAllMutate]);

  return {
    items,
    // `isLoading` n'est true qu'au tout premier fetch quand le cache est vide.
    // Une fois que `data` arrive, il devient false même si on refetch en
    // background (`isFetching` couvre ce cas mais on ne veut pas re-display
    // le skeleton à chaque refetch).
    isLoading: enabled && isLoading,
    add: apiAdd,
    remove: apiRemove,
    updateProgress: apiUpdateProgress,
    reset: apiReset,
    clear: apiClear,
  };
}

/** Dédoublonne par `playlistId` en gardant l'épisode avec le `epNum` le plus
 *  élevé pour chaque playlist. Pattern Netflix : sur la section « Continue
 *  à regarder », on ne montre qu'une seule card par série — la dernière
 *  vidéo touchée de la série. L'ordre `-watchedAt` du parent est préservé :
 *  les playlists récemment touchées restent en tête. */
function dedupeByPlaylist(items: ContinueWatchingEntry[]): ContinueWatchingEntry[] {
  const bestByPlaylist = new Map<number, ContinueWatchingEntry>();
  for (const it of items) {
    const existing = bestByPlaylist.get(it.playlistId);
    if (!existing || it.epNum > existing.epNum) {
      bestByPlaylist.set(it.playlistId, it);
    }
  }
  // On parcourt la liste originale (donc dans l'ordre `-watchedAt`) et on
  // ne garde que les items qui sont le « best » de leur playlist (identité
  // de référence). Évite de réordonner par epNum, ce qui mettrait en
  // premier les playlists où l'user est le plus avancé — pas le but.
  return items.filter((it) => bestByPlaylist.get(it.playlistId) === it);
}

/** Hook unifié — bascule localStorage ↔ API selon l'état de `useMe()`. La
 *  surface publique reste identique, seul le store sous-jacent change.
 *  Applique en plus un dédoublonnage par playlist (cf. `dedupeByPlaylist`). */
export function useContinueWatching(): ContinueWatchingApi {
  const me = useMe();
  const isConnected = !!me.data;

  // On appelle TOUJOURS les deux hooks (ordre stable des hooks), et on
  // retourne celui qui correspond à l'état d'auth. La version remote est
  // disabled (`enabled: false`) quand non connectée → pas de fetch 401.
  const local = useLocalContinueWatching();
  const remote = useRemoteContinueWatching(isConnected);
  const source = isConnected ? remote : local;

  const items = useMemo(() => dedupeByPlaylist(source.items), [source.items]);

  return { ...source, items };
}
