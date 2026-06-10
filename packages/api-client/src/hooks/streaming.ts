import { STALE_TIMES } from "@gamestackr/constants";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { queryKeys } from "../queryKeys";
import type { Creator, Game, PaginatedPlaylists, Playlist, PlaylistRow } from "../types";
import { extractRelativePath, fetchAllPages } from "../utils";
import type { ApiHooksDeps } from "./deps";

/** Options de sort/filtre exposées au frontend pour la fiche créateur.
 *  Mappent sur les `ordering_fields` du PlaylistViewSet et le filterset
 *  `game=<id>`. Inclus dans la queryKey pour refetch propre au changement. */
interface PlaylistsByCreatorParams {
  ordering?: string;
  gameId?: number | null;
}

/** Hooks streaming : creators, playlists, vidéos. */
export function createStreamingHooks({ fetcher }: ApiHooksDeps) {
  function usePlaylistsByGame(gameId: number | undefined) {
    return useQuery({
      queryKey: queryKeys.playlists.byGame(gameId),
      queryFn: () => fetcher<PaginatedPlaylists>(`/v1/playlists/?game=${gameId}`),
      enabled: Boolean(gameId),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function usePlaylistsByCreator(creatorId: number | undefined) {
    return useQuery({
      queryKey: queryKeys.playlists.byCreator(creatorId),
      queryFn: () => fetcher<PaginatedPlaylists>(`/v1/playlists/?creator=${creatorId}`),
      enabled: Boolean(creatorId),
      staleTime: STALE_TIMES.catalog,
    });
  }

  /** Version infinite pour les pages creator avec beaucoup de playlists. Même
   *  stratégie que useGamesInfinite : 1ʳᵉ page via path query, suivantes via
   *  `next` cursor du serveur. */
  function usePlaylistsByCreatorInfinite(
    creatorId: number | undefined,
    params: PlaylistsByCreatorParams = {},
  ) {
    const { ordering, gameId } = params;
    return useInfiniteQuery({
      queryKey: queryKeys.playlists.byCreatorInfinite(creatorId, ordering, gameId),
      queryFn: ({ pageParam }: { pageParam?: string }) => {
        if (pageParam) return fetcher<PaginatedPlaylists>(extractRelativePath(pageParam));
        const search = new URLSearchParams();
        if (creatorId !== undefined) search.set("creator", String(creatorId));
        if (gameId != null) search.set("game", String(gameId));
        if (ordering) search.set("ordering", ordering);
        return fetcher<PaginatedPlaylists>(`/v1/playlists/?${search.toString()}`);
      },
      initialPageParam: undefined as string | undefined,
      getNextPageParam: (lastPage) => lastPage.next ?? undefined,
      enabled: Boolean(creatorId),
      staleTime: STALE_TIMES.catalog,
      placeholderData: keepPreviousData,
    });
  }

  /** Liste des jeux uniques couverts par le créateur — index pour
   *  l'autocomplete de filtrage. Endpoint plat (non paginé) côté API. */
  function useCreatorGames(slug: string | undefined) {
    return useQuery({
      queryKey: queryKeys.creators.games(slug),
      queryFn: () => fetcher<Game[]>(`/v1/creators/${encodeURIComponent(slug ?? "")}/games/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useCreator(slug: string | undefined) {
    return useQuery({
      queryKey: queryKeys.creators.detail(slug),
      queryFn: () => fetcher<Creator>(`/v1/creators/${encodeURIComponent(slug ?? "")}/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  /** Creators avec ≥ `minPlaylists` playlists visibles — alimente les rangs
   *  creator de la home (seuil 15). Filtré/annoté serveur via `?min_playlists=N`.
   *  `fetchAllPages` car la home en pioche un sous-ensemble (shuffle). */
  function useEligibleCreators(minPlaylists: number) {
    return useQuery({
      queryKey: queryKeys.creators.eligible(minPlaylists),
      queryFn: () =>
        fetchAllPages<Creator>(
          fetcher,
          `/v1/creators/?min_playlists=${minPlaylists}&ordering=name`,
        ),
      staleTime: STALE_TIMES.catalog,
    });
  }

  /** Échantillon random de playlists pour le rang creator de la home — forme
   *  slim avec `first_video_youtube_id`. Tirage côté serveur (ORDER BY RAND()). */
  function useCreatorRowPlaylists(slug: string | undefined) {
    return useQuery({
      queryKey: queryKeys.creators.rowPlaylists(slug),
      queryFn: () =>
        fetcher<PlaylistRow[]>(`/v1/creators/${encodeURIComponent(slug ?? "")}/row-playlists/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  /** Playlists les plus regardées récemment (engagement watch-history) —
   *  alimente la row « Tendances » de la home. Forme slim `PlaylistRow[]`
   *  (non paginée, plafonnée serveur). `timeframe` = fenêtre d'agrégation. */
  function useTrendingPlaylists(timeframe: "week" | "month" = "week") {
    return useQuery({
      queryKey: queryKeys.playlists.trending(timeframe),
      queryFn: () => fetcher<PlaylistRow[]>(`/v1/playlists/trending/?timeframe=${timeframe}`),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function usePlaylist(id: number | undefined) {
    return useQuery({
      queryKey: queryKeys.playlists.detail(id),
      queryFn: () => fetcher<Playlist>(`/v1/playlists/${id}/`),
      enabled: Boolean(id),
      staleTime: STALE_TIMES.catalog,
    });
  }

  return {
    usePlaylistsByGame,
    usePlaylistsByCreator,
    usePlaylistsByCreatorInfinite,
    useCreatorGames,
    useCreator,
    useEligibleCreators,
    useCreatorRowPlaylists,
    useTrendingPlaylists,
    usePlaylist,
  };
}
