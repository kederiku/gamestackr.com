import { STALE_TIMES } from "@gamestackr/constants";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type {
  ApiFetch,
  AuthAdapter,
  Creator,
  Franchise,
  Game,
  Genre,
  InfiniteFilters,
  LoginInput,
  PaginatedFranchises,
  PaginatedGames,
  PaginatedGenres,
  PaginatedPlaylists,
  PaginatedTags,
  Playlist,
  Tag,
} from "./types";
import { extractPageFromUrl, extractRelativePath } from "./utils";

interface CreateApiHooksOptions {
  fetcher: ApiFetch;
  auth: AuthAdapter;
}

/**
 * Crée le set de hooks React Query pour une app donnée. Le `fetcher` (apiFetch)
 * et l'`auth` adapter portent la stratégie spécifique à la plateforme :
 * - web : cookies httpOnly, refresh /api/auth/web/refresh/
 * - mobile : Bearer token AsyncStorage, refresh /api/auth/token/refresh/
 */
export function createApiHooks({ fetcher, auth }: CreateApiHooksOptions) {
  // ---------- Auth ----------

  function useMe() {
    const enabled = auth.useIsAuthEnabled?.() ?? true;
    return useQuery({
      queryKey: ["me"],
      queryFn: auth.fetchCurrentUser,
      retry: false,
      staleTime: STALE_TIMES.user,
      enabled,
    });
  }

  function useLogin() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (input: LoginInput) => auth.login(input),
      onSuccess: ({ user }) => {
        qc.setQueryData(["me"], user);
      },
    });
  }

  function useLogout() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: () => auth.logout(),
      onSuccess: () => {
        qc.clear();
      },
    });
  }

  // ---------- Catalogs ----------

  function useRecentGames() {
    return useQuery({
      queryKey: ["games", "recent"],
      queryFn: () => fetcher<PaginatedGames>("/api/games/?ordering=-created_at"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGamesByGenre(slug: string | undefined) {
    return useQuery({
      queryKey: ["games", "by-genre", slug],
      queryFn: () =>
        fetcher<PaginatedGames>(
          `/api/games/?genre=${encodeURIComponent(slug ?? "")}&ordering=-created_at`,
        ),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGamesByFranchise(slug: string | undefined) {
    return useQuery({
      queryKey: ["games", "by-franchise", slug],
      queryFn: () =>
        fetcher<PaginatedGames>(`/api/games/?franchise=${encodeURIComponent(slug ?? "")}`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGamesByTag(slug: string | undefined) {
    return useQuery({
      queryKey: ["games", "by-tag", slug],
      queryFn: () =>
        fetcher<PaginatedGames>(
          `/api/games/?tag=${encodeURIComponent(slug ?? "")}&ordering=-created_at`,
        ),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGenres() {
    return useQuery({
      queryKey: ["genres", "all"],
      queryFn: async () => {
        const all: Genre[] = [];
        let url: string | null = "/api/genres/?ordering=name";
        while (url) {
          const page: PaginatedGenres = await fetcher<PaginatedGenres>(url);
          all.push(...page.results);
          url = page.next ? extractRelativePath(page.next) : null;
        }
        return all;
      },
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useFranchises() {
    return useQuery({
      queryKey: ["franchises", "all"],
      queryFn: async () => {
        const all: Franchise[] = [];
        let url: string | null = "/api/franchises/?ordering=name";
        while (url) {
          const page: PaginatedFranchises = await fetcher<PaginatedFranchises>(url);
          all.push(...page.results);
          url = page.next ? extractRelativePath(page.next) : null;
        }
        return all;
      },
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useTags() {
    return useQuery({
      queryKey: ["tags", "all"],
      queryFn: async () => {
        const all: Tag[] = [];
        let url: string | null = "/api/tags/?ordering=name";
        while (url) {
          const page: PaginatedTags = await fetcher<PaginatedTags>(url);
          all.push(...page.results);
          url = page.next ? extractRelativePath(page.next) : null;
        }
        return all;
      },
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGame(slug: string | undefined) {
    return useQuery({
      queryKey: ["games", "detail", slug],
      queryFn: () => fetcher<Game>(`/api/games/${encodeURIComponent(slug ?? "")}/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function usePrefetchGame() {
    const queryClient = useQueryClient();
    return (slug: string | undefined) => {
      if (!slug) return;
      queryClient.prefetchQuery({
        queryKey: ["games", "detail", slug],
        queryFn: () => fetcher<Game>(`/api/games/${encodeURIComponent(slug)}/`),
        staleTime: STALE_TIMES.catalog,
      });
    };
  }

  // ---------- Streaming ----------

  function usePlaylistsByGame(gameId: number | undefined) {
    return useQuery({
      queryKey: ["playlists", "by-game", gameId],
      queryFn: () => fetcher<PaginatedPlaylists>(`/api/playlists/?game=${gameId}`),
      enabled: Boolean(gameId),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function usePlaylistsByCreator(creatorId: number | undefined) {
    return useQuery({
      queryKey: ["playlists", "by-creator", creatorId],
      queryFn: () => fetcher<PaginatedPlaylists>(`/api/playlists/?creator=${creatorId}`),
      enabled: Boolean(creatorId),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useCreator(slug: string | undefined) {
    return useQuery({
      queryKey: ["creators", "detail", slug],
      queryFn: () => fetcher<Creator>(`/api/creators/${encodeURIComponent(slug ?? "")}/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function usePlaylist(id: number | undefined) {
    return useQuery({
      queryKey: ["playlists", "detail", id],
      queryFn: () => fetcher<Playlist>(`/api/playlists/${id}/`),
      enabled: Boolean(id),
      staleTime: STALE_TIMES.catalog,
    });
  }

  // ---------- Browse (infinite) ----------

  function useGamesInfinite(filters: InfiniteFilters) {
    const queryString = buildQueryString(filters);
    return useInfiniteQuery({
      queryKey: ["games", "infinite", filters],
      queryFn: ({ pageParam = 1 }) => {
        const sep = queryString ? "&" : "";
        return fetcher<PaginatedGames>(`/api/games/?page=${pageParam}${sep}${queryString}`);
      },
      initialPageParam: 1,
      getNextPageParam: (lastPage) => extractPageFromUrl(lastPage.next),
      staleTime: STALE_TIMES.catalog,
      placeholderData: keepPreviousData,
    });
  }

  return {
    useMe,
    useLogin,
    useLogout,
    useRecentGames,
    useGamesByGenre,
    useGamesByFranchise,
    useGamesByTag,
    useGenres,
    useFranchises,
    useTags,
    useGame,
    usePrefetchGame,
    usePlaylistsByGame,
    usePlaylistsByCreator,
    useCreator,
    usePlaylist,
    useGamesInfinite,
  };
}

function buildQueryString(filters: InfiniteFilters): string {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.ordering) params.set("ordering", filters.ordering);
  if (filters.franchise) params.set("franchise", filters.franchise);
  if (filters.genres) {
    for (const slug of filters.genres) params.append("genre", slug);
  }
  if (filters.tags) {
    for (const slug of filters.tags) params.append("tag", slug);
  }
  return params.toString();
}
